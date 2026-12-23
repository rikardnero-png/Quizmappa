import { describe, expect, it } from "vitest";
import { bank, kidsBank } from "../shared/bank";
import { createGame, isCorrectPlacement, KIDS_BLOCKED, pick, SECONDS, viewFor } from "../shared/game";
import type { CategoryId, ResanRound, TimelineRound, Topp10Round } from "../shared/types";
import { Harness } from "./harness";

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
    h.next();
    expect(h.s.phase).toBe("standings");
    expect(h.s.teams.find((t) => t.id === "t1")!.score).toBe(10);
    expect(h.s.teams.find((t) => t.id === "t2")!.score).toBe(0);
  });

  it("ett lag kan inte stoppa på samma poäng som ett annat lag", () => {
    const h = Harness.started();
    h.choose("resan");
    h.act(h.captain("t1"), { type: "resanAnswer", text: "Paris" });
    expect(() => h.act(h.captain("t2"), { type: "resanAnswer", text: "Rom" })).toThrow(/10 poäng/);
    h.wait(SECONDS.resanClue);
    h.act(h.captain("t2"), { type: "resanAnswer", text: "Rom" });
    expect((h.s.round as ResanRound).answers.t2.points).toBe(8);
  });

  it("utan svar går resan igenom alla ledtrådar", () => {
    const h = Harness.started();
    h.choose("resan");
    for (let i = 0; i < 5; i++) h.wait(SECONDS.resanClue);
    expect((h.s.round as ResanRound).step).toBe("reveal");
    h.next();
    expect(h.s.phase).toBe("standings");
  });
});

describe("Topp 10", () => {
  function setup() {
    const h = Harness.started();
    h.choose("topp10");
    const r = h.s.round as Topp10Round;
    const list = bank.lists.find((l) => l.id === r.listId)!;
    const first = r.turnTeamId;
    return { h, list, first, second: first === "t1" ? "t2" : "t1" };
  }
  const round = (h: Harness) => h.s.round as Topp10Round;
  const score = (h: Harness, id: string) => h.s.teams.find((t) => t.id === id)!.score;

  it("laget som valde börjar, sedan svarar lagen varannan gång och väljer innan de gissar", () => {
    const { h, list, first, second } = setup();
    h.act(h.captain(first), { type: "topp10Answer", text: list.answers[0].text });
    // Inget att förlora ännu: andra laget gissar direkt.
    expect(round(h).turnTeamId).toBe(second);
    expect(round(h).step).toBe("answer");
    expect(() => h.act(h.captain(first), { type: "topp10Answer", text: list.answers[1].text })).toThrow();
    h.act(h.captain(second), { type: "topp10Answer", text: list.answers[1].text });
    // Första laget har 1 i potten och väljer först.
    expect(round(h).turnTeamId).toBe(first);
    expect(round(h).step).toBe("decide");
    expect(() => h.act(h.captain(first), { type: "topp10Answer", text: list.answers[2].text })).toThrow();
    h.act(h.captain(first), { type: "topp10Decide", cont: true });
    expect(round(h).step).toBe("answer");
    h.act(h.captain(first), { type: "topp10Answer", text: list.answers[2].text });
    expect(round(h).turnTeamId).toBe(second);
    expect(round(h).step).toBe("decide");
  });

  it("när ett lag stannat kör det andra vidare själv", () => {
    const { h, list, first, second } = setup();
    h.act(h.captain(first), { type: "topp10Answer", text: list.answers[0].text });
    h.act(h.captain(second), { type: "topp10Answer", text: list.answers[1].text });
    h.act(h.captain(first), { type: "topp10Decide", cont: false });
    expect(round(h).turnTeamId).toBe(second);
    h.act(h.captain(second), { type: "topp10Decide", cont: true });
    h.act(h.captain(second), { type: "topp10Answer", text: list.answers[2].text });
    expect(round(h).turnTeamId).toBe(second);
    h.act(h.captain(second), { type: "topp10Decide", cont: false });
    expect(round(h).step).toBe("done");
    h.next();
    expect(score(h, first)).toBe(1);
    expect(score(h, second)).toBe(2);
  });

  it("fel svar tömmer lagets pott och laget är ute", () => {
    const { h, list, first, second } = setup();
    h.act(h.captain(first), { type: "topp10Answer", text: list.answers[0].text });
    h.act(h.captain(second), { type: "topp10Answer", text: list.answers[1].text });
    h.act(h.captain(first), { type: "topp10Decide", cont: true });
    h.act(h.captain(first), { type: "topp10Answer", text: "zzzz" });
    expect(round(h).teams[first]).toEqual({ pot: 0, status: "busted" });
    expect(round(h).turnTeamId).toBe(second);
    h.act(h.captain(second), { type: "topp10Decide", cont: true });
    h.act(h.captain(second), { type: "topp10Answer", text: list.answers[2].text });
    h.act(h.captain(second), { type: "topp10Decide", cont: false });
    h.next();
    expect(score(h, first)).toBe(0);
    expect(score(h, second)).toBe(2);
  });

  it("samma svar två gånger straffas inte", () => {
    const { h, list, first, second } = setup();
    h.act(h.captain(first), { type: "topp10Answer", text: list.answers[0].text });
    h.act(h.captain(second), { type: "topp10Answer", text: list.answers[0].text });
    expect(round(h).step).toBe("answer");
    expect(round(h).turnTeamId).toBe(second);
    expect(round(h).teams[second].status).toBe("active");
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
    // Laget får se sitt fel och var kortet hörde hemma, även när omgången är slut.
    const own = (viewFor(h.s, "b1", bank, h.now).round as any).teams;
    expect(own.t2.result).toMatchObject({ correct: false, placement: target, card: { year: evYear } });
    expect(own.t2.result.timeline.map((c: any) => c.year)).toEqual(years);
    expect(isCorrectPlacement(years, own.t2.result.rightPlacement, evYear)).toBe(true);
    expect(own.t1.result).toBeNull();
    h.next();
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
  it("går att spela från start till vinnare genom att låta tiden gå och trycka Fortsätt", () => {
    const h = Harness.started();
    h.runUntil("finished");
    expect(h.s.phase).toBe("finished");
    expect(h.s.winners?.length).toBeGreaterThan(0);
    // Varje kategori har spelats högst två gånger.
    expect(Math.max(...Object.values(h.s.categoryUses))).toBeLessThanOrEqual(1);
    expect(Object.values(h.s.categoryUses).reduce((a, b) => a + b)).toBe(5);
  });

  it("finalen: satsning, rätt svar dubblar insatsen, fel drar av", () => {
    const h = Harness.started();
    h.runUntil("final");
    h.s.teams[0].score = 10;
    h.s.teams[1].score = 6;
    h.act(h.captain(h.s.teams[0].id), { type: "finalBet", amount: 4 });
    expect(() => h.act(h.captain(h.s.teams[1].id), { type: "finalBet", amount: 7 })).toThrow();
    h.act(h.captain(h.s.teams[1].id), { type: "finalBet", amount: 6 });
    expect(h.s.final!.step).toBe("question");
    const q = bank.finals.find((f) => f.id === h.s.final!.questionId)!;
    h.act(h.captain(h.s.teams[0].id), { type: "finalAnswer", option: (q.correct + 1) % 4 });
    h.act(h.captain(h.s.teams[1].id), { type: "finalAnswer", option: q.correct });
    // Alla ser svaren och satsningarna, men varken facit eller poäng.
    expect(h.s.final!.step).toBe("answers");
    expect(h.s.deadline).toBeNull();
    const shown = viewFor(h.s, "a2", bank, h.now).final!;
    expect(shown.teams[h.s.teams[1].id]).toMatchObject({ answer: q.correct, bet: 6 });
    expect(shown.correct).toBeUndefined();
    expect(shown.teams[h.s.teams[1].id].delta).toBeUndefined();
    expect(h.s.teams.map((t) => t.score)).toEqual([10, 6]);
    expect(() => h.act("b1", { type: "skip" })).toThrow();
    h.next();
    expect(h.s.final!.step).toBe("reveal");
    expect(h.s.teams[0].score).toBe(6);
    expect(h.s.teams[1].score).toBe(12);
    h.next();
    expect(h.s.phase).toBe("finished");
    expect(h.s.winners).toEqual([h.s.teams[1].id]);
  });

  it("oavgjort leder till utslagsfråga där närmast vinner", () => {
    const h = Harness.started();
    h.runUntil("final");
    h.s.teams[0].score = 5;
    h.s.teams[1].score = 5;
    h.wait(SECONDS.finalBet);
    h.wait(SECONDS.finalQuestion);
    h.next();
    h.next();
    expect(h.s.phase).toBe("tiebreak");
    const q = bank.tiebreaks.find((t) => t.id === h.s.tiebreak!.questionId)!;
    h.act(h.captain(h.s.teams[0].id), { type: "tiebreakAnswer", value: q.answer + 10 });
    h.act(h.captain(h.s.teams[1].id), { type: "tiebreakAnswer", value: q.answer - 1 });
    const shown = viewFor(h.s, "a2", bank, h.now).tiebreak!;
    expect(shown.answers[h.s.teams[1].id].value).toBe(q.answer - 1);
    expect(shown.answer).toBeUndefined();
    expect(h.s.winners).toBeFalsy();
    h.next();
    expect(h.s.winners).toEqual([h.s.teams[1].id]);
    h.next();
    expect(h.s.phase).toBe("finished");
  });
});

describe("Fortsätt-knappen", () => {
  it("resultatskärmar står kvar tills värden trycker Fortsätt", () => {
    const h = Harness.started();
    h.choose("resan");
    for (let i = 0; i < 5; i++) h.wait(SECONDS.resanClue);
    expect(h.s.deadline).toBeNull();
    h.wait(600);
    expect((h.s.round as ResanRound).step).toBe("reveal");
    expect(() => h.act("b1", { type: "skip" })).toThrow(/värden/);
    h.next();
    expect(h.s.phase).toBe("standings");
    h.wait(600);
    expect(h.s.phase).toBe("standings");
    h.next();
    expect(h.s.phase).toBe("choose");
  });

  it("andra spelare kan trycka Fortsätt om värden har tappat anslutningen", () => {
    const h = Harness.started();
    h.choose("resan");
    for (let i = 0; i < 5; i++) h.wait(SECONDS.resanClue);
    h.s.players.find((p) => p.id === "a1")!.connected = false;
    h.act("b1", { type: "skip" });
    expect(h.s.phase).toBe("standings");
  });

  it("odömda svar blir fel efter en minut, sedan väntar spelet på Fortsätt", () => {
    const h = Harness.started();
    h.choose("resan");
    h.act(h.captain("t1"), { type: "resanAnswer", text: "Ingenstans" });
    h.wait(SECONDS.resanClue);
    h.act(h.captain("t2"), { type: "resanAnswer", text: "Ingenstans" });
    expect(() => h.next()).toThrow();
    h.wait(SECONDS.resanJudging);
    expect(Object.values((h.s.round as ResanRound).answers).every((a) => a.verdict === "wrong")).toBe(true);
    expect(h.s.deadline).toBeNull();
    h.next();
    expect(h.s.phase).toBe("standings");
  });
});

describe("Avbryta quizet", () => {
  it("värden kan avbryta mitt i, andra kan inte", () => {
    const h = Harness.started();
    h.choose("narmast");
    const other = h.s.players.find((p) => p.id !== h.s.hostId)!.id;
    expect(() => h.act(other, { type: "abortGame" })).toThrow();
    h.act(h.s.hostId!, { type: "abortGame" });
    expect(h.s.phase).toBe("lobby");
    expect(h.s.round).toBeNull();
    expect(h.s.teams.every((t) => t.score === 0)).toBe(true);
  });
});

describe("rättning är inte för snäll", () => {
  it("korta godkända svar (kemiska tecken) måste stämma exakt", async () => {
    const { matches, bestMatch } = await import("../shared/text");
    expect(matches("butan", ["Bor", "B"])).toBe(false);
    expect(matches("Bor", ["Bor", "B"])).toBe(true);
    expect(matches("b", ["Bor", "B"])).toBe(true);
    expect(matches("Kol", ["Kol", "C"])).toBe(true);
    expect(matches("koks", ["Kol", "C"])).toBe(false);
    expect(matches("Paris i Frankrike", ["Paris"])).toBe(true);
    expect(matches("Götebrog", ["Göteborg"])).toBe(true);
    const list = bank.lists.find((l) => l.question.includes("grundämnen"))!;
    expect(bestMatch("butan", list.answers.map((a) => [a.text, ...(a.accept ?? [])]))).toBeNull();
  });
});

describe("Resan: nästa nivå", () => {
  it("när alla lag som gissar trycker Nästa nivå kommer nästa ledtråd direkt", () => {
    const h = Harness.started();
    h.choose("resan");
    const r = () => h.s.round as ResanRound;
    h.act(h.captain("t1"), { type: "resanNext" });
    expect(r().clueIndex).toBe(0);
    h.act(h.captain("t2"), { type: "resanNext" });
    expect(r().clueIndex).toBe(1);
    expect(r().nextVotes).toEqual([]);
    // Ett lag som stoppat behöver inte trycka.
    h.act(h.captain("t1"), { type: "resanAnswer", text: "Paris" });
    h.act(h.captain("t2"), { type: "resanNext" });
    expect(r().clueIndex).toBe(2);
  });
});

describe("Nyligen spelade frågor", () => {
  it("hamnar sist i slumpningen, och bland dem tas den som spelades längst sedan", () => {
    const h = Harness.started();
    const items = [{ id: "x1" }, { id: "x2" }, { id: "x3" }];
    const ctx = { ...h.ctx(), recent: { x1: 5, x2: 9 } };
    expect(pick(items, h.s, ctx).id).toBe("x3");
    const ctx2 = { ...h.ctx(), recent: { x1: 5, x2: 3, x3: 9 } };
    h.s.used = [];
    expect(pick(items, h.s, ctx2).id).toBe("x2");
  });
});

describe("barnläge", () => {
  it("värden slår på barnläge; svåra kategorier spärras och frågorna kommer från barnbanken", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    expect(() => h.act("b1", { type: "setKids", kids: true })).toThrow();
    h.act("a1", { type: "setKids", kids: true });
    h.act("a1", { type: "start" });
    expect(() => h.act("a1", { type: "setKids", kids: false })).toThrow();
    const v = viewFor(h.s, "a1", kidsBank, h.now);
    for (const c of KIDS_BLOCKED) expect(v.categories.find((x) => x.id === c)?.blocked).toBeTruthy();
    expect(() => h.choose("resan")).toThrow();
    h.runUntil("finished");
    expect(h.s.used.length).toBeGreaterThan(0);
    const kidsIds = new Set(
      [...kidsBank.trivia, ...kidsBank.brain, ...kidsBank.events, ...kidsBank.finals, ...kidsBank.tiebreaks, ...kidsBank.topics, ...kidsBank.bids, ...kidsBank.ten, ...kidsBank.puzzles, ...kidsBank.places, ...kidsBank.flock, ...kidsBank.scales, ...kidsBank.films, ...kidsBank.rooms].map((x) => x.id),
    );
    for (const id of h.s.used) expect(kidsIds.has(id), id).toBe(true);
    for (const c of KIDS_BLOCKED) expect(h.s.categoryUses[c] ?? 0).toBe(0);
  });

  it("varje barnkategori går att spela igenom", () => {
    for (const c of ["tidslinjen", "procenten", "hjarnslappet", "duellen", "pingpong", "narmast", "tiokampen", "budkrig"] as const) {
      const h = new Harness();
      h.act("a1", { type: "join", name: "Anna", create: true });
      h.act("b1", { type: "join", name: "Bertil" });
      h.act("a1", { type: "setKids", kids: true });
      h.act("a1", { type: "start" });
      h.choose(c);
      h.runUntil("standings");
      expect(h.s.phase, c).toBe("standings");
    }
  });
});

describe("slutskärmen", () => {
  it("sparar poäng per omgång och finalen, och spelarna kan rösta på spelade kategorier", () => {
    const h = Harness.started();
    h.runUntil("finished");
    const log = h.s.log!;
    expect(log).toHaveLength(6);
    expect(log[5].category).toBe("final");
    // Summan av omgångarna stämmer med slutpoängen.
    for (const t of h.s.teams) expect(log.reduce((sum, l) => sum + (l.deltas[t.id] ?? 0), 0)).toBe(t.score);
    const played = log[0].category as CategoryId;
    const notPlayed = (["resan", "topp10", "tidslinjen", "procenten", "hjarnslappet", "litar"] as CategoryId[]).find((c) => !log.some((l) => l.category === c))!;
    h.act("b1", { type: "voteCategory", category: played, vote: 1 });
    expect(viewFor(h.s, "b1", bank, h.now).myVotes).toEqual({ [played]: 1 });
    h.act("b1", { type: "voteCategory", category: played, vote: 0 });
    expect(viewFor(h.s, "b1", bank, h.now).myVotes).toEqual({});
    expect(() => h.act("b1", { type: "voteCategory", category: notPlayed, vote: 1 })).toThrow();
    h.act("a1", { type: "newGame" });
    expect(h.s.log).toEqual([]);
  });

  it("snabbaste rätta svaret i Hjärnsläppet sparas", () => {
    const h = Harness.started();
    h.choose("hjarnslappet");
    for (let i = 0; i < 5; i++) {
      const r = h.s.round as any;
      const q = bank.brain.find((b) => b.id === r.questions[r.index])!;
      h.now += 1000 + i * 500;
      h.act(h.captain("t1"), { type: "brainAnswer", option: q.correct } as any);
      h.act(h.captain("t2"), { type: "brainAnswer", option: 1 - q.correct } as any);
    }
    h.next();
    expect(h.s.phase).toBe("standings");
    expect(h.s.fastest).toEqual({ teamId: "t1", ms: 1000 });
  });
});

describe("återanslutning", () => {
  it("den som kommer in mitt i spelet utan lag kan lämna (för att ta över en plats)", () => {
    const h = Harness.started();
    h.act("x9", { type: "join", name: "Nytt namn" });
    expect(h.s.players.find((p) => p.id === "x9")?.teamId).toBeNull();
    h.act("x9", { type: "leaveGame" });
    expect(h.s.players.some((p) => p.id === "x9")).toBe(false);
    expect(() => h.act("a2", { type: "leaveGame" })).toThrow();
  });
});
