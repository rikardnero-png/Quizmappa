import { describe, expect, it } from "vitest";
import { hurdlePlacement } from "../shared/categories/hinderbana";
import { viewFor } from "../shared/game";
import { distanceAt, makeTrack, metres, newRunner, speed, step, type Runner } from "../shared/hurdle";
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

/** Letar efter en väg genom banan med korta och långa hopp. Ger längden. */
function solve(seed: number, easy: boolean, goal: number) {
  const track = makeTrack(seed, easy);
  const seen = new Set<number>();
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
      } while (!c.dead && (hold ? !c.ground : i < 6));
      if (!c.dead) stack.push(c);
    }
  }
  return far;
}

describe("Hinderbanans bana", () => {
  it("är likadan på alla mobiler", () => {
    expect(makeTrack(42, false)).toEqual(makeTrack(42, false));
    expect(makeTrack(42, false)).not.toEqual(makeTrack(43, false));
  });

  it("går att klara långt", () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const easy of [false, true]) {
        const goal = easy ? 10_000 : 15_000;
        expect(solve(seed, easy, goal), `bana ${seed}`).toBeGreaterThanOrEqual(goal);
      }
    }
  });

  it("går snabbare hela tiden", () => {
    for (const easy of [false, true]) for (let x = 0; x < 20_000; x += 500) expect(speed(x + 500, easy)).toBeGreaterThan(speed(x, easy));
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

  it("avslutar löpningen direkt när en är ensam kvar", () => {
    const h = running();
    const a = round(h).lineup.t1[0];
    h.wait(20);
    h.act("b1", { type: "hurdleOut", metres: 90 });
    h.act(a, { type: "hurdleOut", metres: 90, last: true });
    expect(round(h)).toMatchObject({ step: "ready", heat: 1, results: { t1: [91], t2: [90] } });
  });

  it("väntar bara kort på en mobil som är borta när alla andra åkt ut", () => {
    const h = running();
    h.wait(20);
    h.act("b1", { type: "hurdleOut", metres: 90 });
    h.wait(2);
    expect(round(h)).toMatchObject({ step: "ready", heat: 1, results: { t1: [0], t2: [90] } });
  });

  it("avslutar löpningen när tiden är slut, även om någon tappat nätet", () => {
    const h = running();
    h.wait(30);
    h.act("b1", { type: "hurdleOut", metres: 90 });
    h.wait(40);
    expect(round(h)).toMatchObject({ step: "ready", heat: 1, results: { t1: [0], t2: [90] } });
  });

  it("delar den högre placeringen vid lika och ger 0 till den som inte sprang", () => {
    expect(hurdlePlacement({ a: [10, 50], b: [50], c: [20], d: [0, 0] })).toEqual({ a: 4, b: 4, c: 1, d: 0 });
  });
});
