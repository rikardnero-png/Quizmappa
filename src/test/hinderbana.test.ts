import { describe, expect, it } from "vitest";
import { hurdlePlacement } from "../shared/categories/hinderbana";
import { viewFor } from "../shared/game";
import { addDuck, distanceAt, hitsCrate, makeCrates, makeTrack, metres, newRunner, speed, step, type Runner } from "../shared/hurdle";
import type { HurdleRound } from "../shared/types";
import { Harness } from "./harness";

const round = (h: Harness) => h.s.round as HurdleRound;

function running(): Harness {
  const h = Harness.started();
  h.choose("hinderbana");
  for (const [team, line] of Object.entries(round(h).lineup)) {
    expect(team).toBeTruthy();
    h.act(line[0], { type: "hurdleReady" });
  }
  return h;
}

/** Letar efter en väg genom banan med korta och långa hopp. Ger längden och vilka lådor som gick att nå. */
function solve(seed: number, easy: boolean, goal: number, ducks: boolean) {
  const track = makeTrack(seed, easy);
  const crates = makeCrates(seed, track, easy);
  if (ducks) for (let x = 600; x < goal; x += speed(x, easy) * 4) addDuck(track, x, easy);
  const seen = new Set<number>();
  const reached = new Set<number>();
  const stack: Runner[] = [newRunner()];
  let far = 0;
  while (stack.length) {
    const s = stack.pop()!;
    const key = Math.round(s.t / 3);
    if (seen.has(key)) continue;
    seen.add(key);
    far = Math.max(far, s.x);
    if (s.x > goal) break;
    for (const hold of [14, 6, 45, 0]) {
      const c = { ...s };
      let i = 0;
      do {
        step(c, track, hold > 0 && i === 0, i < hold, easy);
        i++;
        crates.forEach((b, j) => Math.abs(b.x - c.x) < 60 && hitsCrate(c, b) && reached.add(j));
      } while (!c.dead && (hold ? !c.ground : i < 6));
      if (!c.dead) stack.push(c);
    }
  }
  return { far, missed: crates.filter((c, j) => c.x < goal - 500 && !reached.has(j)).length };
}

describe("Hinderbanans bana", () => {
  it("är likadan på alla mobiler", () => {
    expect(makeTrack(42, false)).toEqual(makeTrack(42, false));
    expect(makeTrack(42, false)).not.toEqual(makeTrack(43, false));
  });

  it("går att klara långt, även med badankor, och alla lådor går att nå", () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const easy of [false, true]) {
        const goal = easy ? 10_000 : 15_000;
        expect(solve(seed, easy, goal, true).far, `bana ${seed}`).toBeGreaterThanOrEqual(goal);
        const plain = solve(seed, easy, goal, false);
        expect(plain.far, `bana ${seed}`).toBeGreaterThanOrEqual(goal);
        expect(plain.missed, `lådor på bana ${seed}`).toBe(0);
      }
    }
  });

  it("räknar ut samma längd som löpningen ger", () => {
    const s = newRunner();
    for (let i = 0; i < 40 * 120; i++) step(s, [], false, false, false);
    expect(Math.abs(s.x - distanceAt(40, false)) / s.x).toBeLessThan(0.005);
  });
});

describe("Hinderbanan", () => {
  it("startar när alla löpare är redo och byter löpare i andra löpningen", () => {
    const h = Harness.started();
    h.choose("hinderbana");
    const first = round(h).lineup.t1[0];
    expect(new Set(round(h).lineup.t1)).toEqual(new Set(["a1", "a2"]));
    const other = first === "a1" ? "a2" : "a1";
    expect(() => h.act(other, { type: "hurdleReady" })).toThrow();
    h.act(first, { type: "hurdleReady" });
    expect(round(h).step).toBe("ready");
    expect(viewFor(h.s, "b1", h.ctx().bank, h.now).round).toMatchObject({ seed: 0 });
    h.act("b1", { type: "hurdleReady" });
    expect(round(h).step).toBe("run");
    expect(round(h).startAt).toBe(h.now + 4000);
    h.wait(20);
    h.act(first, { type: "hurdleOut", metres: 100 });
    expect(round(h).step).toBe("run");
    h.act("b1", { type: "hurdleOut", metres: 80 });
    expect(round(h)).toMatchObject({ step: "ready", heat: 1, results: { t1: [100], t2: [80] } });
    h.act(other, { type: "hurdleReady" });
    h.act("b1", { type: "hurdleReady" });
    h.wait(25);
    h.act(other, { type: "hurdleOut", metres: 60 });
    h.act("b1", { type: "hurdleOut", metres: 120 });
    expect(round(h).step).toBe("done");
    h.next();
    expect(h.s.phase).toBe("standings");
    expect(h.s.lastRoundResult?.deltas).toEqual({ t1: 2, t2: 4 });
  });

  it("godtar inte längre löpning än tiden räcker till", () => {
    const h = running();
    h.wait(9); // 5 sekunder in i löpningen
    h.act("b1", { type: "hurdleOut", metres: 5000 });
    expect(round(h).out.t2).toBeLessThanOrEqual(metres(distanceAt(6, false)));
  });

  it("avslutar löpningen när tiden är slut, även om någon tappat nätet", () => {
    const h = running();
    h.wait(30);
    h.act("b1", { type: "hurdleOut", metres: 90 });
    h.wait(40);
    expect(round(h)).toMatchObject({ step: "ready", heat: 1, results: { t1: [0], t2: [90] } });
  });

  it("skickar sabotage bara från lådor man hunnit fram till, en gång per låda", () => {
    const h = running();
    const r = round(h);
    const crates = makeCrates(r.seed, makeTrack(r.seed, false), false);
    expect(() => h.act("b1", { type: "hurdleSend", crate: 3, target: "t1" })).toThrow();
    h.wait(20);
    expect(() => h.act("b1", { type: "hurdleSend", crate: 0, target: "t2" })).toThrow();
    h.act("b1", { type: "hurdleSend", crate: 0, target: "t1" });
    expect(round(h).events).toEqual([{ id: 0, s: crates[0].s, from: "t2", to: "t1" }]);
    expect(() => h.act("b1", { type: "hurdleSend", crate: 0, target: "t1" })).toThrow();
    h.act(round(h).lineup.t1[0], { type: "hurdleOut", metres: 70 });
    expect(() => h.act("b1", { type: "hurdleSend", crate: 1, target: "t1" })).toThrow();
  });

  it("delar den högre placeringen vid lika och ger 0 till den som inte sprang", () => {
    expect(hurdlePlacement({ a: [10, 50], b: [50], c: [20], d: [0, 0] })).toEqual({ a: 4, b: 4, c: 1, d: 0 });
  });
});
