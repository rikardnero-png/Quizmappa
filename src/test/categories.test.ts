import { describe, expect, it } from "vitest";
import { tenPlacement } from "../shared/categories/tiokampen";
import { bank } from "../shared/bank";
import { SECONDS, viewFor } from "../shared/game";
import { flockPoints } from "../shared/categories/flocken";
import { isPercentCorrect } from "../shared/categories/procenten";
import type { BidRound, BidView, ScaleRound, ScaleView, SportRound, SportView, TenRound, FlockRound, MusicRound, BrainRound, DuelRound, NearRound, PercentRound, PingRound, TrustRound } from "../shared/types";
import { distanceKm } from "../shared/categories/narmast";
import { Harness } from "./harness";
import { formatRecord, parseRecord } from "../shared/sportFormat";
import { scalePoints } from "../shared/categories/skalan";

const score = (h: Harness, id: string) => h.s.teams.find((t) => t.id === id)!.score;

/** Lag t1 har två spelare (a1, a2), lag t2 en (b1). */
function started() {
  return Harness.started();
}

describe("Procenten", () => {
  it("ett lag väljer svårighet och alla lag får samma fråga, lagen turas om", () => {
    const h = started();
    h.choose("procenten");
    const r = () => h.s.round as PercentRound;
    const first = r().order![0];
    const other = first === "t1" ? "t2" : "t1";
    expect(() => h.act(h.captain(other), { type: "percentLevel", level: 10 })).toThrow();
    h.act(h.captain(first), { type: "percentLevel", level: 10 });
    expect(r().step).toBe("answer");
    expect(r().teams.t1.puzzleId).toBe(r().teams.t2.puzzleId);
    const v = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(v.teams.t1.puzzle).toBe(v.teams.t2.puzzle);
    expect(v.teams.t1.answer).toBeUndefined();
    const p = bank.puzzles.find((x) => x.id === r().teams.t1.puzzleId)!;
    expect(p.level).toBe(10);
    h.act(h.captain("t1"), { type: "percentAnswer", text: p.answer });
    h.act(h.captain("t2"), { type: "percentAnswer", text: "nej" });
    expect(r().step).toBe("reveal");
    // Bara ett lag rätt: ingen snabbhetsbonus.
    expect(r().teams.t1.total).toBe(3);
    h.next();
    expect(r().step).toBe("level");
    expect((viewFor(h.s, "b1", bank, h.now).round as any).chooser).toBe(other);
    h.wait(SECONDS.percentLevel);
    h.wait(SECONDS.percentAnswer);
    h.next();
    expect(h.s.phase).toBe("standings");
    expect(score(h, "t1")).toBe(3);
  });

  it("laget som svarar rätt först får en bonuspoäng", () => {
    const h = started();
    h.choose("procenten");
    const r = () => h.s.round as PercentRound;
    h.act(h.captain(r().order![0]), { type: "percentLevel", level: 90 });
    const ans = bank.puzzles.find((p) => p.id === r().teams.t1.puzzleId)!.answer;
    h.wait(5);
    h.act(h.captain("t2"), { type: "percentAnswer", text: ans });
    h.wait(5);
    h.act(h.captain("t1"), { type: "percentAnswer", text: ans });
    expect(r().teams.t2.bonus).toBe(true);
    expect(r().teams.t1.bonus).toBe(false);
    expect(r().teams.t2.total).toBe(2);
    expect(r().teams.t1.total).toBe(1);
  });

  it("ingen snabbhetsbonus om bara ett lag svarar rätt", () => {
    const h = started();
    h.choose("procenten");
    const r = () => h.s.round as PercentRound;
    h.act(h.captain(r().order![0]), { type: "percentLevel", level: 90 });
    const ans = bank.puzzles.find((p) => p.id === r().teams.t1.puzzleId)!.answer;
    h.act(h.captain("t1"), { type: "percentAnswer", text: ans });
    h.act(h.captain("t2"), { type: "percentAnswer", text: "fel svar" });
    expect(r().teams.t1.bonus).toBe(false);
    expect(r().teams.t1.total).toBe(1);
  });

  it("koder måste stämma exakt", () => {
    const p = bank.puzzles.find((x) => x.answer === "IVOE")!;
    expect(isPercentCorrect(p, "ivoe")).toBe(true);
    expect(isPercentCorrect(p, "IVOF")).toBe(false);
  });

  it("rättar tal snällt", () => {
    const p = bank.puzzles.find((x) => x.answer === "7,5")!;
    expect(isPercentCorrect(p, "7.5")).toBe(true);
    expect(isPercentCorrect(p, "7,5 grader")).toBe(false);
    const t = bank.puzzles.find((x) => x.answer === "11:25")!;
    expect(isPercentCorrect(t, "11.25")).toBe(true);
    expect(isPercentCorrect(t, "11:25")).toBe(true);
    const n = bank.puzzles.find((x) => x.answer === "312211")!;
    expect(isPercentCorrect(n, "312 211")).toBe(true);
  });
});

describe("Hjärnsläppet", () => {
  it("+1 för rätt, +2 inom 5 sekunder, −1 för fel, 0 utan svar, och nästa fråga kommer direkt", () => {
    const h = started();
    h.choose("hjarnslappet");
    const r = () => h.s.round as BrainRound;
    const q = (i: number) => bank.brain.find((b) => b.id === r().questions[i])!;
    h.wait(6);
    h.act(h.captain("t1"), { type: "brainAnswer", option: q(0).correct });
    h.act(h.captain("t2"), { type: "brainAnswer", option: 1 - q(0).correct });
    expect(r().index).toBe(1);
    h.act(h.captain("t1"), { type: "brainAnswer", option: q(1).correct });
    h.wait(SECONDS.brainQuestion);
    h.wait(SECONDS.brainQuestion);
    h.wait(SECONDS.brainQuestion);
    h.wait(SECONDS.brainQuestion);
    expect(r().step).toBe("reveal");
    h.next();
    // Fråga 1: rätt men långsamt (+1). Fråga 2: rätt direkt (+2).
    expect(score(h, "t1")).toBe(3);
    expect(score(h, "t2")).toBe(-1);
  });
});

describe("Litar ni på mig?", () => {
  it("en svarar i hemlighet, kaptenen gissar, ensamlag får poäng för rätt svar", () => {
    const h = started();
    h.choose("litar");
    const r = () => h.s.round as TrustRound;
    const t1 = r().teams.t1;
    expect(t1.solo).toBe(false);
    expect(t1.answererId).not.toBe(h.captain("t1"));
    expect(r().teams.t2.solo).toBe(true);
    const q1 = bank.trivia.find((q) => q.id === t1.questionId)!;
    h.act(t1.answererId, { type: "trustAnswer", option: q1.correct });
    const captainView = viewFor(h.s, h.captain("t1"), bank, h.now).round as any;
    expect(captainView.teams.t1.answer).toBeUndefined();
    expect(captainView.teams.t1.correct).toBeUndefined();
    h.act(h.captain("t1"), { type: "trustGuess", guess: "right" });
    const q2 = bank.trivia.find((q) => q.id === r().teams.t2.questionId)!;
    h.act("b1", { type: "trustAnswer", option: q2.correct });
    expect(r().step).toBe("reveal");
    expect(r().points).toEqual({ t1: 3, t2: 2 });
    h.next();
    // Fråga två: nya frågor, poängen läggs ihop.
    expect(r().step).toBe("answer");
    expect(r().index).toBe(1);
    expect(r().teams.t1.questionId).not.toBe(t1.questionId);
    const correct = (id: string) => bank.trivia.find((q) => q.id === r().teams[id].questionId)!.correct;
    h.act(r().teams.t1.answererId, { type: "trustAnswer", option: correct("t1") });
    h.act(h.captain("t1"), { type: "trustGuess", guess: "right" });
    h.act("b1", { type: "trustAnswer", option: correct("t2") });
    h.next();
    expect(h.s.phase).toBe("standings");
    expect(score(h, "t1")).toBe(6);
    expect(score(h, "t2")).toBe(4);
  });
});

describe("Litar ni på mig? med delad telefon", () => {
  it("telefonen skickas till svararen och tillbaka, laget gissar på samma telefon", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a2", { type: "join", name: "Alva" });
    h.act("a2", { type: "setTeam", teamId: "t1" });
    h.act("b1", { type: "setTeamSize", teamId: "t2", size: 3 });
    h.act("a1", { type: "start" });
    h.choose("litar");
    const r = () => h.s.round as TrustRound;
    const t2 = r().teams.t2;
    expect(t2.solo).toBe(false);
    expect(t2.shared).toBe(true);
    expect(t2.answererId).toBe("b1");
    expect(() => h.act("b1", { type: "trustGuess", guess: "right" })).toThrow();
    const q2 = bank.trivia.find((q) => q.id === t2.questionId)!;
    h.act("b1", { type: "trustAnswer", option: (q2.correct + 1) % q2.options.length });
    const v = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(v.teams.t2.answer).toBeUndefined();
    h.act("b1", { type: "trustGuess", guess: "wrong" });
    const t1 = r().teams.t1;
    const q1 = bank.trivia.find((q) => q.id === t1.questionId)!;
    h.act(t1.answererId, { type: "trustAnswer", option: q1.correct });
    h.act(h.captain("t1"), { type: "trustGuess", guess: "wrong" });
    expect(r().step).toBe("reveal");
    expect(r().points).toEqual({ t1: 0, t2: 2 });
  });
});

describe("Duellen", () => {
  it("spelare 1 mot 1, sedan 2 mot 2; antalet dueller följer största laget", () => {
    const h = started();
    h.choose("duellen");
    const r = () => h.s.round as DuelRound;
    const q = () => bank.trivia.find((x) => x.id === r().questions[r().index])!;
    // Lag 1 har två spelare, lag 2 en: två dueller, Bertil spelar båda.
    expect(r().duels).toBe(2);
    expect(r().lineup.t1[0]).not.toBe(r().lineup.t1[1]);
    expect(r().lineup.t2).toEqual(["b1", "b1"]);
    const d1 = r().duelists.t1;
    expect(r().questions).toHaveLength(10);
    // Paus innan duellen: bara duellanterna trycker Redo, och frågan syns inte än.
    expect(r().step).toBe("ready");
    expect((viewFor(h.s, "b1", bank, h.now).round as any).question).toBe("");
    const other = d1 === "a1" ? "a2" : "a1";
    expect(() => h.act(other, { type: "duelReady" })).toThrow();
    h.act(d1, { type: "duelReady" });
    expect(r().step).toBe("ready");
    h.act("b1", { type: "duelReady" });
    expect(r().step).toBe("question");
    // Duell 1: fel låser ute; lag 1 tar tre av fem.
    h.act("b1", { type: "duelAnswer", option: (q().correct + 1) % 4 });
    expect(() => h.act("b1", { type: "duelAnswer", option: q().correct })).toThrow();
    h.act(d1, { type: "duelAnswer", option: q().correct });
    for (let i = 1; i < 5; i++) {
      expect(r().duelWinner).toBeUndefined();
      h.next();
      h.act(i < 3 ? d1 : "b1", { type: "duelAnswer", option: q().correct });
    }
    expect(r().duelWinner).toEqual(["t1"]);
    h.next();
    // Paus igen innan duell 2; värden kan starta den.
    expect(r().step).toBe("ready");
    h.next();
    expect(r().step).toBe("question");
    // Duell 2: den andra spelaren i lag 1.
    expect(r().duel).toBe(1);
    expect(r().duelists.t1).not.toBe(d1);
    expect(() => h.act(d1, { type: "duelAnswer", option: q().correct })).toThrow();
    for (let i = 0; i < 5; i++) {
      h.act("b1", { type: "duelAnswer", option: q().correct });
      h.next();
    }
    expect(r().step).toBe("done");
    h.next();
    expect(score(h, "t1")).toBe(2);
    expect(score(h, "t2")).toBe(2);
  });

  it("en mot en ger tre dueller", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a1", { type: "start" });
    h.choose("duellen");
    const r = () => h.s.round as DuelRound;
    const q = () => bank.trivia.find((x) => x.id === r().questions[r().index])!;
    expect(r().duels).toBe(3);
    expect(new Set(r().questions).size).toBe(15);
    // Anna vinner duell 1 och 3, Bertil duell 2.
    for (const winner of ["a1", "b1", "a1"]) {
      expect(r().step).toBe("ready");
      h.act("a1", { type: "duelReady" });
      h.act("b1", { type: "duelReady" });
      for (let i = 0; i < 5; i++) {
        h.act(winner, { type: "duelAnswer", option: q().correct });
        h.next();
      }
    }
    expect(r().step).toBe("done");
    h.next();
    const team = (id: string) => h.s.players.find((p) => p.id === id)!.teamId!;
    expect(score(h, team("a1"))).toBe(4);
    expect(score(h, team("b1"))).toBe(2);
  });

  it("delad telefon räknas som flera spelare", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("b1", { type: "setTeamSize", teamId: "t2", size: 3 });
    h.act("a1", { type: "start" });
    h.choose("duellen");
    const r = h.s.round as DuelRound;
    expect(r.duels).toBe(3);
    expect((viewFor(h.s, "b1", bank, h.now).round as any).shared.t2).toEqual({ player: 1, of: 3 });
  });
});

describe("Ping-pong", () => {
  it("lagen turas om, upprepning åker ut, okända svar döms av nästa lag", () => {
    const h = started();
    h.s.chooserIndex = 0;
    h.choose("pingpong");
    const r = () => h.s.round as PingRound;
    const topic = bank.topics.find((t) => t.id === r().topicId)!;
    const first = r().turnTeamId;
    const second = first === "t1" ? "t2" : "t1";
    h.act(h.captain(first), { type: "pingAnswer", text: topic.answers[0].text });
    expect(r().turnTeamId).toBe(second);
    h.act(h.captain(second), { type: "pingAnswer", text: "Något helt påhittat" });
    expect(r().step).toBe("judge");
    expect(r().pending?.judgeTeamId).toBe(first);
    h.act(h.captain(first), { type: "pingJudge", ok: true });
    expect(r().turnTeamId).toBe(first);
    h.act(h.captain(first), { type: "pingAnswer", text: topic.answers[0].text });
    expect(r().step).toBe("done");
    h.next();
    // Placeringspoäng: vinnaren 4, tvåan 2.
    expect(score(h, second)).toBe(4);
    expect(score(h, first)).toBe(2);
  });

  it("tiden ute åker ut", () => {
    const h = started();
    h.choose("pingpong");
    const first = (h.s.round as PingRound).turnTeamId;
    h.wait(SECONDS.pingClock);
    expect((h.s.round as PingRound).out).toEqual([{ teamId: first, reason: "time" }]);
  });

  it("varje lag har en egen klocka för hela omgången som står still på andras tur", () => {
    const h = started();
    h.choose("pingpong");
    const r = () => h.s.round as PingRound;
    const topic = bank.topics.find((t) => t.id === r().topicId)!;
    const first = r().turnTeamId;
    const second = first === "t1" ? "t2" : "t1";
    const left = () => (h.s.deadline! - h.now) / 1000;
    const clock = () => (viewFor(h.s, "b1", bank, h.now).round as any).clock;
    expect(left()).toBe(60);
    h.wait(20);
    h.act(h.captain(first), { type: "pingAnswer", text: topic.answers[0].text });
    expect(left()).toBe(60);
    // 60 − 20 + 10 sekunder för rätt svar.
    expect(clock()).toEqual({ [first]: 50, [second]: 60 });
    h.wait(10);
    // Medan svaret döms går ingens klocka.
    h.act(h.captain(second), { type: "pingAnswer", text: "Något helt påhittat" });
    expect(left()).toBe(SECONDS.pingJudge);
    h.wait(5);
    h.act(h.captain(first), { type: "pingJudge", ok: true });
    expect(left()).toBe(50);
    h.wait(49);
    h.act(h.captain(first), { type: "pingAnswer", text: topic.answers[1].text });
    // Även ett svar som nästa lag godkänner ger 10 sekunder.
    expect(left()).toBe(60);
    h.act(h.captain(second), { type: "pingAnswer", text: topic.answers[2].text });
    expect(left()).toBe(11);
    h.wait(11);
    expect(r().step).toBe("done");
    expect(r().out).toEqual([{ teamId: first, reason: "time" }]);
  });
});

describe("Närmast vinner", () => {
  it("räknar avstånd rätt", () => {
    // Stockholm–Göteborg är ungefär 400 km fågelvägen.
    expect(distanceKm({ lat: 59.33, lon: 18.07 }, { lat: 57.71, lon: 11.97 })).toBeGreaterThan(380);
    expect(distanceKm({ lat: 59.33, lon: 18.07 }, { lat: 57.71, lon: 11.97 })).toBeLessThan(420);
  });

  it("fem frågor med städer och sevärdheter, sist tre flaggor med 1 poäng per rätt nål", () => {
    const h = started();
    h.choose("narmast");
    const r = () => h.s.round as NearRound;
    const place = () => bank.places.find((p) => p.id === r().places[r().index])!;
    expect(r().places).toHaveLength(5);
    expect(r().flags).toHaveLength(3);
    const types = r().places.map((id) => bank.places.find((p) => p.id === id)!.type ?? "place");
    expect(types.filter((t) => t === "sight").length).toBe(2);
    expect(types.filter((t) => t === "place").length).toBe(3);
    expect((viewFor(h.s, "b1", bank, h.now).round as any).total).toBe(6);
    for (let i = 0; i < 5; i++) {
      const p = place();
      if (p.type === "sight") expect((viewFor(h.s, "b1", bank, h.now).round as any).place.name).toBeUndefined();
      // Lag 1 vinner de tre första frågorna, lag 2 de två sista.
      const near = { lat: p.lat, lon: p.lon };
      const far = { lat: p.lat, lon: p.lon > 0 ? p.lon - 90 : p.lon + 90 };
      h.act(h.captain("t1"), { type: "mapPin", ...(i < 3 ? near : far) });
      expect(() => h.act(h.captain("t1"), { type: "mapPin", ...near })).toThrow();
      h.act(h.captain("t2"), { type: "mapPin", ...(i < 3 ? far : near) });
      expect(r().step).toBe("result");
      h.next();
    }
    // Flaggfrågan: namnen döljs tills resultatet.
    expect(r().step).toBe("place");
    const flags = r().flags!.map((id) => bank.places.find((p) => p.id === id)!);
    const v = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(v.flags.map((f: any) => f.flag)).toEqual(flags.map((f) => f.flag));
    expect(v.flags.every((f: any) => f.name === undefined)).toBe(true);
    expect(() => h.act(h.captain("t1"), { type: "mapPin", lat: 0, lon: 0 })).toThrow();
    expect(() => h.act(h.captain("t1"), { type: "mapFlagPins", pins: [null, null, null] })).toThrow();
    // Lag 1 prickar alla tre, lag 2 bara den första (de andra hamnar i havet).
    h.act(h.captain("t1"), { type: "mapFlagPins", pins: flags.map((f) => ({ lat: f.lat, lon: f.lon })) });
    expect(r().step).toBe("place");
    h.act(h.captain("t2"), { type: "mapFlagPins", pins: [{ lat: flags[0].lat, lon: flags[0].lon }, { lat: -50, lon: -140 }, null] });
    expect(r().step).toBe("result");
    const after = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(after.flags.map((f: any) => f.name)).toEqual(flags.map((f) => f.name));
    expect(after.flagResult.hits).toEqual({ t1: 3, t2: 1 });
    h.next();
    expect(r().step).toBe("done");
    // Slutskärmen: summan av placeringspoängen, flaggorna och poängen för omgången.
    const end = viewFor(h.s, "b1", bank, h.now).round as any;
    expect(end.wins).toEqual({ t1: 3 * 2 + 2 * 1, t2: 3 * 1 + 2 * 2 });
    expect(end.flagHits).toEqual({ t1: 3, t2: 1 });
    expect(end.roundPoints).toEqual({ t1: 6 + 3, t2: 3 + 1 });
    expect(end.roundWinners).toEqual(["t1"]);
    h.next();
    // Slutplacering: lag 1 vann 3 frågor (6 p), lag 2 två (3 p), plus flaggnålarna.
    expect(score(h, "t1")).toBe(6 + 3);
    expect(score(h, "t2")).toBe(3 + 1);
  });

  it("lag utan nål när tiden går ut kan inte vinna platsen", () => {
    const h = started();
    h.choose("narmast");
    const r = () => h.s.round as NearRound;
    h.act(h.captain("t2"), { type: "mapPin", lat: 0, lon: 0 });
    h.wait(60);
    expect(r().step).toBe("result");
    expect(r().pins.t1[0]).toBeNull();
  });
});

describe("Musik", () => {
  it("Jag vet döms av andra laget i båda delarna", () => {
    const h = started();
    h.choose("musik");
    const r = () => h.s.round as MusicRound;
    const anyT1 = h.s.players.find((p) => p.teamId === "t1")!.id;
    // Rad 1: lag 1 trycker, lag 2 dömer fel => −1
    h.act(anyT1, { type: "musicBuzz" });
    expect(() => h.act(h.captain("t2"), { type: "musicBuzz" })).toThrow();
    // 10 sekunder att säga låten, rätt svar syns inte under tiden.
    expect(r().step).toBe("answer");
    expect((viewFor(h.s, h.captain("t2"), bank, h.now).round as any).answer).toBeUndefined();
    h.wait(10);
    expect(r().step).toBe("judge");
    expect(() => h.act(h.captain("t1"), { type: "musicJudge", ok: true })).toThrow();
    h.act(h.captain("t2"), { type: "musicJudge", ok: false });
    expect(r().step).toBe("result");
    expect(r().points.t1).toBe(-1);
    h.next();
    // Rad 2: lag 2 trycker, lag 1 dömer rätt => +1
    h.act(h.captain("t2"), { type: "musicBuzz" });
    h.wait(10);
    h.act(h.captain("t1"), { type: "musicJudge", ok: true });
    expect(r().points.t2).toBe(1);
    h.next();
    // Rad 3–5: ingen trycker
    for (let i = 0; i < 3; i++) {
      h.wait(60);
      expect(r().step).toBe("result");
      h.next();
    }
    // Del 2: vad låten handlar om, samma Jag vet-flöde utan alternativ.
    expect(r().part).toBe("lyric");
    expect(r().clues).toHaveLength(5);
    const part1 = r().lines.map((id) => bank.music.lines.find((l) => l.id === id)!.song);
    expect(r().clues.some((c) => part1.includes(c.song))).toBe(false);
    expect((viewFor(h.s, "b1", bank, h.now).round as any).answer).toBeUndefined();
    for (let i = 0; i < 5; i++) {
      h.act(h.captain("t1"), { type: "musicBuzz" });
      h.wait(10);
      h.act(h.captain("t2"), { type: "musicJudge", ok: true });
      h.next();
    }
    expect(r().step).toBe("done");
    h.next();
    expect(score(h, "t1")).toBe(4);
    expect(score(h, "t2")).toBe(1);
  });

  it("värdens egna textrader används först och syns inte för spelarna", () => {
    const h = started();
    h.act("a1", { type: "setCustomLyrics", text: "En egen rad | Min låt | Min artist\nfel format\nRad två | Låt två |" });
    expect(h.s.customLyrics).toHaveLength(2);
    expect(viewFor(h.s, "b1", bank, h.now).customLyrics).toBeUndefined();
    expect(viewFor(h.s, "a1", bank, h.now).customLyrics).toBe(2);
    expect(() => h.act("b1", { type: "setCustomLyrics", text: "x | y | z" })).toThrow();
    h.choose("musik");
    const r = h.s.round as MusicRound;
    expect(r.clues.filter((c) => c.own).map((c) => c.song).sort()).toEqual(["Låt två", "Min låt"]);
    expect(r.clues).toHaveLength(5);
  });
});

describe("Flocken", () => {
  it("lag som delar telefon svarar en gång per spelare, flest lika svar ger poäng", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a2", { type: "join", name: "Alva" });
    h.act("a2", { type: "setTeam", teamId: "t1" });
    // Bertil har en telefon för tre spelare.
    h.act("b1", { type: "setTeamSize", teamId: "t2", size: 3 });
    h.act("a1", { type: "start" });
    h.choose("flocken");
    const r = () => h.s.round as FlockRound;
    // Lag 1 har två telefoner: en gång per person.
    h.act("a1", { type: "flockAnswer", option: 0 });
    expect(() => h.act("a1", { type: "flockAnswer", option: 0 })).toThrow();
    h.act("a2", { type: "flockAnswer", option: 1 });
    // Lag 2 skickar runt telefonen tre gånger.
    h.act("b1", { type: "flockAnswer", option: 0 });
    h.act("b1", { type: "flockAnswer", option: 0 });
    expect(r().step).toBe("answer");
    h.act("b1", { type: "flockAnswer", option: 2 });
    expect(r().step).toBe("result");
    // Alternativ 0 valdes av tre (flocken): lag 1 får 1, lag 2 får 2.
    expect(r().points).toEqual({ t1: 1, t2: 2 });
  });

  it("räknar upp mindre lag när lagen är olika stora", () => {
    const h = Harness.started();
    expect(flockPoints(h.s, { t1: 8, t2: 4 })).toEqual({ t1: 8, t2: 8 });
    h.s.teams[0].size = 3;
    h.s.teams[1].size = 2;
    expect(flockPoints(h.s, { t1: 7, t2: 5 })).toEqual({ t1: 7, t2: 8 });
    h.s.teams[1].size = 3;
    expect(flockPoints(h.s, { t1: 7, t2: 5 })).toEqual({ t1: 7, t2: 5 });
    // Hela omgången: ingen flock på de tre sista frågorna.
    const g = Harness.started();
    g.choose("flocken");
    g.act("a1", { type: "flockAnswer", option: 0 });
    g.act("a2", { type: "flockAnswer", option: 1 });
    g.act("b1", { type: "flockAnswer", option: 0 });
    g.runUntil("standings");
    expect(score(g, "t1")).toBe(1);
    expect(score(g, "t2")).toBe(2);
  });

  it("ingen flock om alla svarar olika", () => {
    const h = Harness.started();
    h.choose("flocken");
    const r = () => h.s.round as FlockRound;
    h.act("a1", { type: "flockAnswer", option: 0 });
    h.act("a2", { type: "flockAnswer", option: 1 });
    h.act("b1", { type: "flockAnswer", option: 2 });
    expect(r().points).toEqual({ t1: 0, t2: 0 });
  });
});

describe("Tiokampen", () => {
  it("rätt fyller potten, stanna säkrar, fel tömmer potten och laget är ute", () => {
    const h = Harness.started();
    h.choose("tiokampen");
    const r = () => h.s.round as TenRound;
    const q = () => bank.ten.find((x) => x.id === r().questions[r().index])!;
    const first = r().turn!;
    const second = first === "t1" ? "t2" : "t1";
    expect(() => h.act(h.captain(second), { type: "tenAnswer", item: 0, option: 0 })).toThrow();
    // Inga svar syns innan de är tagna.
    expect((viewFor(h.s, "b1", bank, h.now).round as any).items[0].answer).toBeUndefined();
    // Första laget: rätt på 0, chansar vidare.
    expect(() => h.act(h.captain(second), { type: "tenStop" })).toThrow();
    h.act(h.captain(first), { type: "tenAnswer", item: 0, option: q().items[0].answer });
    expect(r().turn).toBe(second);
    expect(() => h.act(h.captain(second), { type: "tenAnswer", item: 0, option: 0 })).toThrow();
    // Andra laget: fel på 1, ute.
    h.act(h.captain(second), { type: "tenAnswer", item: 1, option: 1 - q().items[1].answer });
    expect(r().status[second]).toBe("out");
    expect(r().turn).toBe(first);
    expect((viewFor(h.s, "a1", bank, h.now).round as any).last).toBe(1);
    // Första laget: rätt på 2 och stannar med 2 poäng. Ingen kvar: frågan slut.
    h.act(h.captain(first), { type: "tenAnswer", item: 2, option: q().items[2].answer });
    expect(r().turn).toBe(first);
    // Ensamt kvar: turen byts inte, men alla får veta att svaret var rätt och laget får ny tid.
    const alone = viewFor(h.s, "b1", bank, h.now);
    expect((alone.round as any).last).toBe(2);
    expect((alone.round as any).items[2].taken.correct).toBe(true);
    expect(alone.deadline).toBe(h.now + SECONDS.tenTurn * 1000);
    h.act(h.captain(first), { type: "tenStop" });
    expect(r().step).toBe("result");
    expect((viewFor(h.s, "a1", bank, h.now).round as any).gained).toEqual({ [first]: 4, [second]: 0 });
    expect(r().points).toEqual({ [first]: 4, [second]: 0 });
    h.next();
    expect(r().gained).toBeUndefined();
    // Fråga 2 börjar med det andra laget.
    expect(r().last).toBeUndefined();
    expect(r().index).toBe(1);
    expect(r().turn).toBe(second);
    // Tiden går ut: laget stannar (med tom pott), sedan det andra.
    h.wait(60);
    h.wait(60);
    expect(r().step).toBe("result");
    h.next();
    h.wait(60);
    h.wait(60);
    h.next();
    expect(r().step).toBe("done");
    h.next();
    expect(score(h, first)).toBe(4);
    expect(score(h, second)).toBe(0);
  });

  it("poängen delas ut efter varje fråga: tre vinster ger 12–6", () => {
    const h = Harness.started();
    h.choose("tiokampen");
    const r = () => h.s.round as TenRound;
    for (let i = 0; i < 3; i++) {
      while (r().step === "turn") {
        const team = r().turn!;
        const q = bank.ten.find((x) => x.id === r().questions[r().index])!;
        const item = q.items.findIndex((_, k) => !r().taken[k]);
        // t2 stannar efter ett rätt, t1 tar resten.
        if (team === "t2" && r().pots.t2 > 0) h.act(h.captain(team), { type: "tenStop" });
        else h.act(h.captain(team), { type: "tenAnswer", item, option: q.items[item].answer });
      }
      expect(r().points).toEqual({ t1: 4 * (i + 1), t2: 2 * (i + 1) });
      h.next();
    }
    h.next();
    expect(score(h, "t1")).toBe(12);
    expect(score(h, "t2")).toBe(6);
  });

  it("ett lag som drar iväg får ändå bara placeringspoäng", () => {
    expect(tenPlacement({ a: 22, b: 3, c: 2, d: 1 })).toEqual({ a: 4, b: 2, c: 1, d: 0 });
    expect(tenPlacement({ a: 5, b: 5, c: 2, d: 0 })).toEqual({ a: 4, b: 4, c: 1, d: 0 });
  });

  it("frågebanken har tio påståenden med giltiga svar", () => {
    for (const q of bank.ten) {
      expect(q.items, q.id).toHaveLength(10);
      for (const it of q.items) expect(q.options[it.answer], `${q.id}: ${it.text}`).toBeDefined();
    }
  });
});

describe("Sport", () => {
  it("klubbmärke, startelva och rekord ger rätt poäng", () => {
    const h = Harness.started();
    h.choose("sport");
    const r = () => h.s.round as SportRound;
    const q = () => r().questions[r().index];
    expect(r().questions.map((x) => x.type)).toEqual(["athlete", "lineup", "record", "athlete", "lineup", "record"]);

    // Gissa idrottaren: t2 ber om nästa ledtråd, t1 svarar rätt på 3 p. Sedan kan t2 inte ta 3 p.
    const ath = bank.sport.athletes.find((c) => c.id === q().id)!;
    expect((viewFor(h.s, "b1", bank, h.now).round as SportView).athlete!.clues).toHaveLength(1);
    h.act("b1", { type: "sportNext" });
    expect(r().clueIndex).toBe(0);
    h.act("a2", { type: "sportAnswer", text: ath.answer.toLowerCase() });
    expect(r().clueIndex).toBe(1); // t2 hade redan bett om nästa ledtråd
    h.act("b1", { type: "sportAnswer", text: "Fel person" });
    expect(r().step).toBe("result");
    expect(r().points).toEqual({ t1: 3, t2: 0 });
    h.next();

    // Startelva: de dolda namnen syns inte förrän efteråt. t1 får båda (efternamn räcker), t2 ett.
    const lineup = bank.sport.lineups.find((l) => l.id === q().id)!;
    const all = lineup.rows.flat();
    const hidden = q().hidden!.map((i) => all[i]);
    const v = viewFor(h.s, "b1", bank, h.now).round as SportView;
    expect(v.lineup!.rows.flat().filter((n) => n === null)).toHaveLength(2);
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(hidden[0]));
    const last = (n: string) => n.split(" ").slice(-1)[0];
    h.act("a1", { type: "sportAnswer", names: [last(hidden[1]), hidden[0]] });
    h.act("b1", { type: "sportAnswer", names: [hidden[0], hidden[0]] });
    expect(r().points).toEqual({ t1: 5, t2: 1 });
    h.next();

    // Rekord: närmast får 2.
    const rec = bank.sport.records.find((x) => x.id === q().id)!;
    h.act("a1", { type: "sportAnswer", value: rec.answer * 1.1 });
    h.act("b1", { type: "sportAnswer", value: rec.answer * 0.95 });
    expect(r().points).toEqual({ t1: 5, t2: 3 });
    h.next();

    // Idrottare 2: tiden går ut på alla tre ledtrådarna.
    for (let i = 0; i < 3; i++) h.wait(SECONDS.sportClue);
    expect(r().step).toBe("result");
    h.next();
    // Resten: tiden går ut utan svar.
    for (let i = 0; i < 2; i++) {
      h.wait(SECONDS.sportLineup);
      h.next();
    }
    expect(r().step).toBe("done");
    h.next();
    expect(score(h, "t1")).toBe(5);
    expect(score(h, "t2")).toBe(3);
  });

  it("tolkar rekordgissningar", () => {
    expect(parseRecord("8,95", "m")).toBe(8.95);
    expect(parseRecord("9.58", "s")).toBe(9.58);
    expect(parseRecord("1:40,91", "s")).toBe(100.91);
    expect(parseRecord("2:00:35", "s")).toBe(7235);
    expect(parseRecord("abc", "m")).toBeNull();
    expect(formatRecord(7170, "s")).toBe("1:59:30");
    expect(formatRecord(100.91, "s")).toBe("1:40,91");
    expect(formatRecord(8.95, "m")).toBe("8,95 m");
  });
});

describe("Budkrig", () => {
  it("alla bjuder samtidigt och dolt, den som svarar får inte bjuda, och högsta budet levererar", () => {
    const h = Harness.started();
    h.choose("budkrig");
    const r = () => h.s.round as BidRound;
    // Först väljer laget vem som svarar; ämnet är dolt. Lag t2 är ensamt och behöver inte välja.
    expect(r().step).toBe("pick");
    expect((viewFor(h.s, "b1", bank, h.now).round as BidView).topic).toBe("");
    expect(r().picked).toEqual(["t2"]);
    expect(() => h.act("b1", { type: "bidPick", num: 1 })).toThrow();
    h.act("a1", { type: "bidPick", playerId: "a2" });
    expect(r().step).toBe("bid");
    expect(r().answerer.t1).toBe("a2");
    // I lag t1 (två telefoner) svarar en spelare och den andra bjuder.
    const t1Answerer = r().answerer.t1!;
    expect(t1Answerer).toBeTruthy();
    expect(r().answerer.t2).toBeNull();
    const t1Bidder = t1Answerer === "a1" ? "a2" : "a1";
    expect(() => h.act(t1Answerer, { type: "bidRaise", bid: 3 })).toThrow();
    h.act(t1Bidder, { type: "bidRaise", bid: 5 });
    expect(() => h.act(t1Bidder, { type: "bidRaise", bid: 6 })).toThrow();
    // Budet syns inte för det andra laget.
    const v = viewFor(h.s, "b1", bank, h.now).round as BidView;
    expect(v.bids).toBeUndefined();
    expect(v.bidded).toEqual(["t1"]);
    expect(JSON.stringify(v)).not.toContain('"bid":5');
    h.now += 1000;
    h.act("b1", { type: "bidRaise", bid: 5 });
    // Lika bud: båda bjuder igen. t2 höjer till 6, t1 står kvar.
    expect(r().step).toBe("bid");
    expect(r().tied).toEqual(["t1", "t2"]);
    expect(() => h.act("b1", { type: "bidRaise", bid: 4 })).toThrow();
    h.act("b1", { type: "bidRaise", bid: 6 });
    h.act(t1Bidder, { type: "bidRaise", bid: 7 });
    expect(r().high).toEqual({ teamId: "t1", bid: 7 });
    expect(r().step).toBe("deliver");
    expect(r().judge).toBe("t2");
    // Budlaget får inte räkna själv.
    expect(() => h.act("a1", { type: "bidCount", delta: 1 })).toThrow();
    for (let i = 0; i < 6; i++) h.act("b1", { type: "bidCount", delta: 1 });
    h.wait(SECONDS.bidDeliver);
    expect(r().success).toBe(false);
    expect(r().points).toEqual({ t1: 0, t2: 2 });
    h.next();
    // Nästa ämne: bara t2 bjuder innan tiden går ut, och klarar sitt bud.
    expect(r().index).toBe(1);
    h.wait(SECONDS.bidPick); // ingen väljer: förvalet gäller
    expect(r().step).toBe("bid");
    h.act("b1", { type: "bidRaise", bid: 1 });
    h.wait(SECONDS.bidTurn);
    expect(r().step).toBe("deliver");
    expect(r().high).toEqual({ teamId: "t2", bid: 1 });
    h.act("a1", { type: "bidCount", delta: 1 });
    expect(r().success).toBe(true);
    expect(r().points).toEqual({ t1: 0, t2: 5 });
    h.next();
    h.wait(SECONDS.bidPick);
    // Lika igen och ingen höjer (tiden går ut): den som bjöd först vinner.
    h.act("b1", { type: "bidRaise", bid: 3 });
    h.now += 1000;
    h.act(r().answerer.t1 === "a1" ? "a2" : "a1", { type: "bidRaise", bid: 3 });
    expect(r().tied).toHaveLength(2);
    h.wait(SECONDS.bidTurn);
    expect(r().high).toEqual({ teamId: "t2", bid: 3 });
  });
});

describe("Boosters", () => {
  it("Joker dubblar, Sabotage halverar och Stöldrundan snor hälften", () => {
    const h = Harness.started();
    h.act(h.captain("t1"), { type: "useBooster", booster: "joker" });
    expect(() => h.act(h.captain("t1"), { type: "useBooster", booster: "stold", target: "t2" })).toThrow(); // en per omgång
    expect(() => h.act(h.captain("t2"), { type: "useBooster", booster: "sabotage" })).toThrow(); // mål saknas
    h.act(h.captain("t2"), { type: "useBooster", booster: "stold", target: "t1" });
    h.choose("hjarnslappet");
    const r = () => h.s.round as BrainRound;
    // t1 svarar rätt snabbt på alla fem (+10), t2 svarar inte.
    for (let i = 0; i < 5; i++) {
      const q = bank.brain.find((x) => x.id === r().questions[i])!;
      h.act(h.captain("t1"), { type: "brainAnswer", option: q.correct });
      h.wait(SECONDS.brainQuestion);
    }
    h.next();
    expect(h.s.phase).toBe("standings");
    // Joker: 10 → 20. Stöld: t2 tar 10.
    expect(score(h, "t1")).toBe(10);
    expect(score(h, "t2")).toBe(10);
    expect(h.s.lastRoundResult?.notes).toHaveLength(2);
    // Samma booster går inte två gånger.
    expect(() => h.act(h.captain("t1"), { type: "useBooster", booster: "joker" })).toThrow();
    h.act(h.captain("t1"), { type: "useBooster", booster: "sabotage", target: "t2" });
    expect(h.s.boosters?.pending).toHaveLength(1);
  });
});

describe("Ospelbara kategorier", () => {
  it("Flocken går inte att välja med bara två spelare totalt", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a1", { type: "start" });
    const cats = viewFor(h.s, "a1", bank, h.now).categories;
    expect(cats.find((c) => c.id === "flocken")!.blocked).toBeTruthy();
    expect(() => h.choose("flocken")).toThrow();
    expect(cats.find((c) => c.id === "litar")!.blocked).toBeTruthy();
    expect(() => h.choose("litar")).toThrow();
    // Med tre spelare (delad telefon räknas) går det.
    const h3 = Harness.started();
    expect(viewFor(h3.s, "a1", bank, h3.now).categories.find((c) => c.id === "flocken")!.blocked).toBeUndefined();
  });
});

describe("Skalan", () => {
  it("ledtrådsgivaren ser talet, laget gissar, motståndarna säger högre eller lägre", () => {
    const h = Harness.started();
    // Lag t2 behöver två spelare.
    h.s.teams.find((t) => t.id === "t2")!.size = 2;
    h.choose("skalan");
    const r = () => h.s.round as ScaleRound;
    expect(r().turns).toHaveLength(2);
    const t1 = r().turns.find((t) => t.teamId === "t1")!;
    expect(t1.giver).toBeTruthy();
    expect(r().turns.find((t) => t.teamId === "t2")!.giver).toBeNull(); // delad telefon
    // Spela tills det är t1:s tur.
    if (r().turns[0].teamId !== "t1") {
      h.act("b1", { type: "scaleClueGiven" });
      h.act("b1", { type: "scaleGuess", value: 50 });
      h.act("a1", { type: "scaleCounter", dir: "higher" });
      h.next();
    }
    const giver = t1.giver!;
    const mate = giver === "a1" ? "a2" : "a1";
    expect((viewFor(h.s, giver, bank, h.now).round as ScaleView).target).toBe(t1.target);
    expect((viewFor(h.s, mate, bank, h.now).round as ScaleView).target).toBeUndefined();
    expect((viewFor(h.s, "b1", bank, h.now).round as ScaleView).target).toBeUndefined();
    // Först ledtråden: ingen kan gissa förrän ledtrådsgivaren tryckt.
    expect(() => h.act(mate, { type: "scaleGuess", value: 50 })).toThrow();
    expect(() => h.act(mate, { type: "scaleClueGiven" })).toThrow();
    h.act(giver, { type: "scaleClueGiven" });
    expect(r().step).toBe("guess");
    expect(() => h.act(giver, { type: "scaleGuess", value: 50 })).toThrow();
    expect(() => h.act("b1", { type: "scaleGuess", value: 50 })).toThrow();
    const guess = t1.target <= 97 ? t1.target + 3 : t1.target - 3;
    h.act(mate, { type: "scaleGuess", value: guess });
    expect(r().step).toBe("counter");
    expect(() => h.act(mate, { type: "scaleCounter", dir: "lower" })).toThrow();
    h.act("b1", { type: "scaleCounter", dir: guess > t1.target ? "lower" : "higher" });
    expect(r().step).toBe("result");
    expect(r().gained.t1).toBe(4);
    expect(r().gained.t2).toBe(1);
  });

  it("poängzoner och spärr när ett lag bara har en spelare", () => {
    expect(scalePoints(50, 53)).toBe(4);
    expect(scalePoints(50, 42)).toBe(3);
    expect(scalePoints(50, 64)).toBe(2);
    expect(scalePoints(50, 65)).toBe(0);
    const h = Harness.started(); // t2 har en spelare
    expect(viewFor(h.s, "a1", bank, h.now).categories.find((c) => c.id === "skalan")!.blocked).toBeTruthy();
    expect(() => h.choose("skalan")).toThrow();
  });
});

describe("Namn i lag som delar telefon", () => {
  it("högst fyra per lag, namn sparas och syns i Flocken", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    expect(() => h.act("b1", { type: "setTeamSize", teamId: "t2", size: 5 })).toThrow();
    h.act("b1", { type: "setTeamSize", teamId: "t2", size: 2 });
    h.act("b1", { type: "setPlayerNames", teamId: "t2", names: ["Bertil", "Cecilia"] });
    h.act("a1", { type: "start" });
    h.choose("flocken");
    h.act("b1", { type: "flockAnswer", option: 0 });
    h.act("b1", { type: "flockAnswer", option: 1 });
    h.act("a1", { type: "flockAnswer", option: 1 });
    const v = viewFor(h.s, "a1", bank, h.now).round as any;
    expect(v.result.voters.t2).toEqual([
      { option: 0, name: "Bertil" },
      { option: 1, name: "Cecilia" },
    ]);
    expect(v.result.voters.t1).toEqual([{ option: 1, name: "Anna" }]);
  });
});
