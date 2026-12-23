import { describe, expect, it } from "vitest";
import { TagPredictor } from "../client/rounds/tagPredictor";
import { finishTagHeat, TAG_DUEL_POINTS, tagPoints } from "../shared/categories/datten";
import { bankFor } from "../shared/bank";
import { isSkippable, viewFor } from "../shared/game";
import { COLS, DT, heightAt, MAPS, NAV, newWorld, pack, ROWS, stepWorld, type Input, type Snapshot, type World } from "../shared/tag";
import type { TagRound } from "../shared/types";
import { Harness } from "./harness";

const round = (h: Harness) => h.s.round as TagRound;

function bots(map: number, players: number, seed: number): World {
  const w = newWorld(map, players, seed);
  for (const p of w.p) p.bot = true;
  return w;
}

describe("rummen i Datten", () => {
  it("har rätt storlek, och alla golv går att nå från varandra", () => {
    MAPS.forEach(({ rows, name }, map) => {
      expect(rows.length, name).toBe(ROWS);
      for (const row of rows) expect(row.length, name).toBe(COLS);
      const { floor, dist } = NAV[map];
      for (const a of floor) for (const b of floor) expect(dist[a][b], `${name} ${a} till ${b}`).toBeLessThan(40);
    });
  });

  it("spelas alltid klart, utan att någon hamnar utanför eller fastnar", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const players = 2 + (seed % 3);
      const w = bots(seed % MAPS.length, players, seed);
      const since = w.p.map((p) => ({ x: p.x, y: p.y, t: 0 }));
      let tags = 0;
      let outside = false;
      let still = 0;
      while (w.phase !== "over") {
        stepWorld(w, []);
        tags += w.ev.filter((e) => e.k === "it" && e.from !== undefined).length;
        w.ev = [];
        w.p.forEach((p, i) => {
          if (p.out) return;
          outside ||= !(p.x > 0 && p.x < COLS && p.y > 0 && p.y < ROWS);
          if (Math.hypot(p.x - since[i].x, p.y - since[i].y) > 0.4) since[i] = { x: p.x, y: p.y, t: w.t };
          still = Math.max(still, w.t - since[i].t);
        });
      }
      expect(outside, `bana ${seed}`).toBe(false);
      expect(still, `bana ${seed}`).toBeLessThan(12);
      expect(w.t).toBeLessThan(200);
      expect([...w.order].sort()).toEqual(w.p.map((_, i) => i));
      expect(tags).toBeGreaterThan(0);
    }
  });

  it("låter datten gå över bara när figurerna nuddar varandra", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const w = bots(seed % MAPS.length, 2 + (seed % 3), seed);
      while (w.phase !== "over") {
        const before = w.it;
        w.ev = [];
        stepWorld(w, []);
        const swap = w.ev.find((e) => e.k === "it");
        if (swap?.k !== "it" || swap.from === undefined) continue;
        expect(swap.from).toBe(before);
        const [a, b] = [w.p[swap.from], w.p[swap.id]];
        expect(Math.hypot(a.x - b.x, a.y - b.y), `bana ${seed}`).toBeLessThan(0.6);
        expect(Math.abs(a.z - b.z)).toBeLessThan(0.6);
      }
    }
  });

  it("räknar ner från 60 sekunder", () => {
    const w = bots(0, 2, 1);
    expect(w.fuse).toBe(60);
  });

  it("låter ingen gå rakt upp på en plattform, men hoppa ner", () => {
    const w = newWorld(0, 2, 1);
    Object.assign(w, { phase: "play", it: 1, fuse: 30, nextEvent: 99, boxT: 99 });
    Object.assign(w.p[1], { x: 9.5, y: 8.5, freeze: 0 });
    const run = (x: number, y: number, input: Input) => {
      Object.assign(w.p[0], { x, y, z: heightAt(0, x, y), vx: 0, vy: 0, freeze: 0 });
      for (let i = 0; i < 90; i++) stepWorld(w, [input]);
      return w.p[0];
    };
    expect(run(1.5, 4.5, { x: 1, y: 0 })).toMatchObject({ z: 0 });
    expect(w.p[0].x).toBeLessThan(2);
    expect(run(7.5, 4.5, { x: -1, y: 0 }).z).toBe(1);
    expect(run(2.5, 4.5, { x: -1, y: 0 }).z).toBe(0);
  });
});

/** En server och en mobil med fördröjning åt båda håll. */
function online(delay: number, seed: number) {
  const w = bots(seed % MAPS.length, 4, seed);
  w.p[0].bot = false;
  const phone = new TagPredictor(0);
  const up: { at: number; n: number; input: Input }[] = [];
  const down: { at: number; snap: Snapshot }[] = [];
  const past: { x: number; y: number }[] = [];
  let input: Input = { x: 0, y: 0 };
  let server: Input = { x: 0, y: 0 };
  let ack = -1;
  let tele = 0;
  const jumps: number[] = [];
  /** Avståndet på mobilen mellan de två, när beskedet om en dattning kommer. */
  const gaps: number[] = [];
  let shown: { x: number; y: number } | null = null;
  for (let i = 0; i < 60 * 40 && w.phase !== "over"; i++) {
    const now = i * DT;
    if (i % 40 === 0) input = { x: Math.cos(i * 1.7), y: Math.sin(i * 1.7) };
    if (i % 3 === 0) up.push({ at: now + delay, n: phone.n, input });
    while (up[0]?.at <= now) {
      const m = up.shift()!;
      server = m.input;
      ack = m.n;
    }
    stepWorld(w, [server]);
    if (ack >= 0) ack++;
    if (w.ev.some((e) => e.k === "portal" || e.k === "swap")) tele = now;
    past.push({ x: w.p[0].x, y: w.p[0].y });
    if (i % 3 === 0) down.push({ at: now + delay, snap: JSON.parse(JSON.stringify(pack(w, [ack, -1, -1, -1]))) as Snapshot });
    if (i % 3 === 0) w.ev = [];
    while (down[0]?.at <= now) {
      const { snap } = down.shift()!;
      for (const e of snap.ev)
        if (e.k === "it" && e.from !== undefined && phone.room) {
          const [a, b] = [phone.shown(e.from), phone.shown(e.id)];
          gaps.push(Math.hypot(a.x - b.x, a.y - b.y));
        }
      phone.receive(snap);
    }
    phone.advance(DT, input);
    if (!phone.room || w.p[0].out) continue;
    const at = phone.shown(0);
    if (shown && now - tele > 1) jumps.push(Math.hypot(at.x - shown.x, at.y - shown.y));
    shown = { x: at.x, y: at.y };
  }
  return { jumps, gaps };
}

describe("Datten över nätet", () => {
  it("visar den egna figuren mjukt även med 60 ms fördröjning åt varje håll", () => {
    const jumps: number[] = [];
    for (let seed = 1; seed <= 6; seed++) jumps.push(...online(0.06, seed).jumps);
    jumps.sort((a, b) => a - b);
    expect(jumps.length).toBeGreaterThan(3000);
    // Som snabbast rör sig figuren ungefär 0,11 rutor per bildruta (superfart med datten).
    expect(jumps[Math.floor(jumps.length * 0.99)]).toBeLessThan(0.2);
  });

  it("visar dattningar nära där de hände, även på långsamma nät", () => {
    for (const [delay, limit] of [[0.03, 0.8], [0.12, 1.4]]) {
      const gaps: number[] = [];
      for (let seed = 1; seed <= 12; seed++) gaps.push(...online(delay, seed).gaps);
      gaps.sort((a, b) => a - b);
      expect(gaps.length).toBeGreaterThan(5);
      expect(gaps[Math.floor(gaps.length * 0.8)], `${delay * 1000} ms`).toBeLessThan(limit);
    }
  });

  it("svarar direkt på tummen, innan servern har svarat", () => {
    const w = newWorld(0, 2, 1);
    Object.assign(w, { phase: "play", it: 1, fuse: 30 });
    Object.assign(w.p[0], { x: 0.5, y: 8.5, freeze: 0 });
    const phone = new TagPredictor(0);
    phone.receive(pack(w, [-1, -1]));
    phone.advance(0.1, { x: 1, y: 0 });
    expect(phone.shown(0).x).toBeGreaterThan(0.6);
  });

  it("har små meddelanden", () => {
    const w = bots(1, 4, 3);
    for (let i = 0; i < 1200; i++) stepWorld(w, []);
    w.ev = [];
    expect(JSON.stringify(pack(w, [1000, 1000, 1000, 1000])).length).toBeLessThan(1100);
  });
});

describe("kategorin Datten", () => {
  it("spelar två lag bäst av tre och byter löpare", () => {
    const h = Harness.started();
    h.choose("datten");
    const [first, second] = round(h).lineup.t1;
    expect(new Set([first, second])).toEqual(new Set(["a1", "a2"]));
    expect(() => h.act(second, { type: "tagReady" })).toThrow();
    h.act(first, { type: "tagReady" });
    expect(round(h).step).toBe("ready");
    h.act("b1", { type: "tagReady" });
    expect(round(h).step).toBe("run");
    expect(isSkippable(h.s)).toBe(false);
    finishTagHeat(h.s, ["t2", "t1"]);
    expect(round(h)).toMatchObject({ step: "ready", heat: 1 });
    expect(viewFor(h.s, "a1", bankFor(h.s), h.now).round).toMatchObject({ runners: { t1: second }, totals: { t1: 0, t2: 1 } });
    h.act(second, { type: "tagReady" });
    h.act("b1", { type: "tagReady" });
    finishTagHeat(h.s, ["t2", "t1"]);
    expect(round(h).step).toBe("done");
    h.next();
    expect(h.s.lastRoundResult?.deltas).toEqual({ t1: 2, t2: 4 });
  });

  it("räknar ihop placeringarna när lagen är fler", () => {
    expect(tagPoints([["a", "b", "c", "d"], ["b", "d", "a", "c"]], ["a", "b", "c", "d"])).toEqual({ a: 5, b: 6, c: 1, d: 2 });
    expect(tagPoints([["a", "b"], ["b", "a"], ["b", "a"]], ["a", "b"])).toEqual({ a: TAG_DUEL_POINTS[1], b: TAG_DUEL_POINTS[0] });
  });

  it("avslutar rundan själv om servern skulle ha tappat den", () => {
    const h = Harness.started();
    h.choose("datten");
    h.next();
    expect(round(h).step).toBe("run");
    h.wait(270);
    expect(round(h).placings).toHaveLength(1);
  });
});
