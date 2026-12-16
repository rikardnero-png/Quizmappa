import { describe, expect, it } from "vitest";
import { bank } from "../shared/bank";
import { applyAction, captainOf, createGame, isCorrectPlacement, SECONDS, tick, viewFor, type Ctx } from "../shared/game";
import type { Action, GameState, ResanRound, TimelineRound, Topp10Round } from "../shared/types";

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

class Harness {
  now = 1_000_000;
  rand = seeded(7);
  s: GameState = createGame("ABCD", this.now);
  ctx(): Ctx {
    return { now: this.now, rand: this.rand, bank };
  }
  act(playerId: string, action: Action) {
    this.s = applyAction(this.s, playerId, action, this.ctx());
  }
  wait(seconds: number) {
    this.now += seconds * 1000;
    this.s = tick(structuredClone(this.s), this.ctx());
  }
  captain(teamId: string) {
    return captainOf(this.s, teamId)!;
  }
  /** Spelare a1, a2 i lag t1 och b1 i lag t2. */
  static started(): Harness {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a2", { type: "join", name: "Alva" });
    h.act("a2", { type: "setTeam", teamId: "t1" });
    h.act("a1", { type: "start" });
    return h;
  }
  chooser() {
    return this.s.teams[this.s.chooserIndex % this.s.teams.length].id;
  }
  choose(category: "resan" | "topp10" | "tidslinjen") {
    this.act(this.captain(this.chooser()), { type: "chooseCategory", category });
  }
}

describe("textmatchning via spel", () => {
  it("tidslinjen räknar samma år som rätt", () => {
    expect(isCorrectPlacement([1900, 2000], 1, 1950)).toBe(true);
    expect(isCorrectPlacement([1900, 2000], 0, 1950)).toBe(false);
    expect(isCorrectPlacement([1900, 2000], 2, 2000)).toBe(true);
    expect(isCorrectPlacement([1900], 0, 1900)).toBe(true);
  });
});

describe("lobby", () => {
  it("första spelaren blir värd och spelare fördelas på lag", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    expect(h.s.hostId).toBe("a1");
    expect(h.s.players.map((p) => p.teamId)).toEqual(["t1", "t2"]);
  });

  it("bara värden kan starta och det krävs två lag", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    expect(() => h.act("a1", { type: "start" })).toThrow(/två lag/);
    h.act("b1", { type: "join", name: "Bertil" });
    expect(() => h.act("b1", { type: "start" })).toThrow(/värden/);
    h.act("a1", { type: "start" });
    expect(h.s.phase).toBe("choose");
  });

  it("kaptenen roterar mellan omgångarna", () => {
    const h = Harness.started();
    const first = h.captain("t1");
    h.s.roundNo = 2;
    expect(h.captain("t1")).not.toBe(first);
  });

  it("tomma lag tas bort vid start", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("a1", { type: "addTeam" });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a1", { type: "start" });
    expect(h.s.teams).toHaveLength(2);
  });
});

describe("Resan", () => {
  it("lag som stoppar tidigt får fler poäng, och svaret döljs för andra lag", () => {
    const h = Harness.started();
    h.choose("resan");
    const r = h.s.round as ResanRound;
    const trip = bank.trips.find((t) => t.id === r.tripId)!;
    h.act(h.captain("t1"), { type: "resanAnswer", text: trip.answer.toUpperCase() });
    const bView = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(bView.answers.t1.text).toBeUndefined();
    expect(bView.correctAnswer).toBeUndefined();
    h.wait(SECONDS.resanClue);
    h.act(h.captain("t2"), { type: "resanAnswer", text: "Fel stad" });
    expect((h.s.round as ResanRound).step).toBe("reveal");
    expect((h.s.round as ResanRound).answers.t2.verdict).toBe("pending");
    expect(() => h.act(h.captain("t2"), { type: "judge", teamId: "t2", ok: true })).toThrow();
    h.act("a2", { type: "judge", teamId: "t2", ok: false });
    h.wait(SECONDS.afterJudging);
    expect(h.s.phase).toBe("standings");
    expect(h.s.teams.find((t) => t.id === "t1")!.score).toBe(10);
    expect(h.s.teams.find((t) => t.id === "t2")!.score).toBe(0);
  });

  it("utan svar går resan igenom alla ledtrådar", () => {
    const h = Harness.started();
    h.choose("resan");
    for (let i = 0; i < 5; i++) h.wait(SECONDS.resanClue);
    expect((h.s.round as ResanRound).step).toBe("reveal");
    h.wait(SECONDS.resanRevealNoJudging);
    expect(h.s.phase).toBe("standings");
  });
});

describe("Topp 10", () => {
  function setup() {
    const h = Harness.started();
    h.choose("topp10");
    const r = h.s.round as Topp10Round;
    const list = bank.lists.find((l) => l.id === r.listId)!;
    return { h, list, active: r.activeTeamId, other: r.activeTeamId === "t1" ? "t2" : "t1" };
  }

  it("rätt svar bygger potten och stanna sparar den", () => {
    const { h, list, active } = setup();
    h.act(h.captain(active), { type: "topp10Answer", text: list.answers[0].text });
    h.act(h.captain(active), { type: "topp10Decide", cont: true });
    h.act(h.captain(active), { type: "topp10Answer", text: list.answers[1].text });
    h.act(h.captain(active), { type: "topp10Decide", cont: false });
    h.wait(SECONDS.topp10Done);
    expect(h.s.teams.find((t) => t.id === active)!.score).toBe(2);
  });

  it("fel svar tömmer potten och nästa lag kan ta över", () => {
    const { h, list, active, other } = setup();
    h.act(h.captain(active), { type: "topp10Answer", text: list.answers[0].text });
    h.act(h.captain(active), { type: "topp10Decide", cont: true });
    h.act(h.captain(active), { type: "topp10Answer", text: "zzzz" });
    expect((h.s.round as Topp10Round).step).toBe("steal");
    h.act(h.captain(other), { type: "topp10Answer", text: list.answers[5].text });
    h.wait(SECONDS.topp10Done);
    expect(h.s.teams.find((t) => t.id === active)!.score).toBe(0);
    expect(h.s.teams.find((t) => t.id === other)!.score).toBe(2);
  });

  it("samma svar två gånger straffas inte", () => {
    const { h, list, active } = setup();
    h.act(h.captain(active), { type: "topp10Answer", text: list.answers[0].text });
    h.act(h.captain(active), { type: "topp10Decide", cont: true });
    h.act(h.captain(active), { type: "topp10Answer", text: list.answers[0].text });
    expect((h.s.round as Topp10Round).step).toBe("answer");
    expect((h.s.round as Topp10Round).pot).toBe(1);
  });

  it("dolda svar skickas inte till mobilerna", () => {
    const { h } = setup();
    const v = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(v.slots.every((x: unknown) => x === null)).toBe(true);
  });
});

describe("Tidslinjen", () => {
  function correctPosition(h: Harness, teamId: string) {
    const r = h.s.round as TimelineRound;
    const year = bank.events.find((e) => e.id === r.events[r.index])!.year;
    const years = r.teams[teamId].timeline.map((id) => bank.events.find((e) => e.id === id)!.year);
    let pos = 0;
    while (pos < years.length && years[pos] <= year) pos++;
    return pos;
  }

  it("rätt kort stannar, fel kort tömmer omgångens kort", () => {
    const h = Harness.started();
    h.choose("tidslinjen");
    h.act(h.captain("t1"), { type: "timelinePlace", position: correctPosition(h, "t1") });
    h.act(h.captain("t2"), { type: "timelinePlace", position: correctPosition(h, "t2") });
    let r = h.s.round as TimelineRound;
    expect(r.step).toBe("decide");
    expect(r.teams.t1.roundCards).toHaveLength(1);
    h.act(h.captain("t1"), { type: "timelineDecide", cont: false });
    h.act(h.captain("t2"), { type: "timelineDecide", cont: true });
    r = h.s.round as TimelineRound;
    expect(r.step).toBe("place");
    // Lag 2 placerar fel med flit.
    const right = correctPosition(h, "t2");
    const wrong = right === 0 ? r.teams.t2.timeline.length + 1 : 0;
    const years = r.teams.t2.timeline.map((id) => bank.events.find((e) => e.id === id)!.year);
    const evYear = bank.events.find((e) => e.id === r.events[r.index])!.year;
    const target = isCorrectPlacement(years, 0, evYear) ? years.length : 0;
    void wrong;
    h.act(h.captain("t2"), { type: "timelinePlace", position: target });
    r = h.s.round as TimelineRound;
    expect(r.step).toBe("done");
    expect(r.teams.t2.status).toBe("busted");
    h.wait(SECONDS.timelineDone);
    expect(h.s.teams.find((t) => t.id === "t1")!.score).toBe(1);
    expect(h.s.teams.find((t) => t.id === "t2")!.score).toBe(0);
  });

  it("andra lags placeringar och årtalet syns inte medan man placerar", () => {
    const h = Harness.started();
    h.choose("tidslinjen");
    h.act(h.captain("t1"), { type: "timelinePlace", position: 0 });
    const v = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(v.current.year).toBeUndefined();
    expect(v.teams.t1.placement).toBeNull();
    expect(v.teams.t1.placed).toBe(true);
  });
});

describe("hela spelet", () => {
  it("går att spela från start till vinnare bara genom att låta tiden gå", () => {
    const h = Harness.started();
    for (let i = 0; i < 2000 && h.s.phase !== "finished"; i++) h.wait(5);
    expect(h.s.phase).toBe("finished");
    expect(h.s.winners?.length).toBeGreaterThan(0);
    // Varje kategori har spelats högst två gånger.
    expect(Math.max(...Object.values(h.s.categoryUses))).toBeLessThanOrEqual(2);
    expect(Object.values(h.s.categoryUses).reduce((a, b) => a + b)).toBe(5);
  });

  it("finalen: satsning, rätt svar dubblar insatsen, fel drar av", () => {
    const h = Harness.started();
    for (let i = 0; i < 2000 && h.s.phase !== "final"; i++) h.wait(5);
    h.s.teams[0].score = 10;
    h.s.teams[1].score = 6;
    h.act(h.captain(h.s.teams[0].id), { type: "finalBet", amount: 4 });
    expect(() => h.act(h.captain(h.s.teams[1].id), { type: "finalBet", amount: 7 })).toThrow();
    h.act(h.captain(h.s.teams[1].id), { type: "finalBet", amount: 6 });
    expect(h.s.final!.step).toBe("question");
    const q = bank.finals.find((f) => f.id === h.s.final!.questionId)!;
    h.act(h.captain(h.s.teams[0].id), { type: "finalAnswer", option: (q.correct + 1) % 4 });
    h.act(h.captain(h.s.teams[1].id), { type: "finalAnswer", option: q.correct });
    expect(h.s.teams[0].score).toBe(6);
    expect(h.s.teams[1].score).toBe(12);
    h.wait(SECONDS.finalReveal);
    expect(h.s.phase).toBe("finished");
    expect(h.s.winners).toEqual([h.s.teams[1].id]);
  });

  it("oavgjort leder till utslagsfråga där närmast vinner", () => {
    const h = Harness.started();
    for (let i = 0; i < 2000 && h.s.phase !== "final"; i++) h.wait(5);
    h.s.teams[0].score = 5;
    h.s.teams[1].score = 5;
    h.wait(SECONDS.finalBet);
    h.wait(SECONDS.finalQuestion);
    h.wait(SECONDS.finalReveal);
    expect(h.s.phase).toBe("tiebreak");
    const q = bank.tiebreaks.find((t) => t.id === h.s.tiebreak!.questionId)!;
    h.act(h.captain(h.s.teams[0].id), { type: "tiebreakAnswer", value: q.answer + 10 });
    h.act(h.captain(h.s.teams[1].id), { type: "tiebreakAnswer", value: q.answer - 1 });
    expect(h.s.winners).toEqual([h.s.teams[1].id]);
    h.wait(SECONDS.tiebreakReveal);
    expect(h.s.phase).toBe("finished");
  });
});
