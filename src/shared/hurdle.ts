/**
 * Hinderbanans regler: bana, fart och hopp. Allt är förutsägbart utifrån banans
 * frö, så att alla mobiler kör exakt samma bana i samma fart. Används både av
 * servern (lådor och rimliga längder) och av spelvyn.
 */

export const DT = 1 / 120;
export const PX_PER_M = 40;
export const PLAYER_W = 22;
export const PLAYER_H = 36;
export const BOX = 28;
export const BOX_Y = 92;
/** Så länge kan en löpning vara. Luckorna krymper så att nästan alla åker ut långt innan. */
export const RUN_MAX_SECONDS = 57;

export type Sabotage = "dimma" | "anka" | "omvand";
export const SABOTAGES: Sabotage[] = ["dimma", "anka", "omvand"];

export type HurdleKind = "bok" | "penna" | "klocka" | "hal" | "plan" | "anka";
export interface Hurdle {
  k: HurdleKind;
  x: number;
  w: number;
  h: number;
  /** Höjd över marken (pappersplanet). */
  b: number;
  /** Färgnummer. */
  c: number;
}
/** Sabotagelåda. Hänger högt: håll kvar hoppet för att nå den. */
export interface Crate {
  x: number;
  s: Sabotage;
}

function rng(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Barnläget börjar lugnare och ökar långsammare. */
function pace(easy: boolean) {
  return easy ? { v0: 240, k: 0.015, shrinkFrom: 9000 } : { v0: 290, k: 0.027, shrinkFrom: 14000 };
}

export function speed(x: number, easy: boolean): number {
  const p = pace(easy);
  return p.v0 + x * p.k;
}

/** Hur långt man hunnit efter en viss tid, om man inte åkt ut. */
export function distanceAt(seconds: number, easy: boolean): number {
  const p = pace(easy);
  return seconds <= 0 ? 0 : (p.v0 / p.k) * (Math.exp(p.k * seconds) - 1);
}

export function makeTrack(seed: number, easy: boolean): Hurdle[] {
  const r = rng(seed);
  const { shrinkFrom } = pace(easy);
  const out: Hurdle[] = [];
  let x = 640;
  let last: HurdleKind | "" = "";
  while (x < 42000) {
    const v = speed(x, easy);
    const p = Math.min(1, x / 9000);
    const q = r();
    let k: HurdleKind;
    if (x < 1500) k = q < 0.6 ? "bok" : "klocka";
    else k = q < 0.25 ? "bok" : q < 0.44 ? "penna" : q < 0.62 ? "klocka" : q < 0.84 ? "hal" : "plan";
    if (k === "plan" && last === "plan") k = "bok";
    const o: Hurdle = { k, x, w: 0, h: 0, b: 0, c: Math.floor(r() * 4) };
    if (k === "bok") {
      o.w = 46 + (p > 0.3 && r() < 0.4 ? 28 : 0);
      o.h = r() < 0.5 ? 26 : 38;
    } else if (k === "penna") {
      o.w = 16;
      o.h = 54 + r() * 8;
    } else if (k === "klocka") {
      o.w = 36;
      o.h = 40;
    } else if (k === "hal") {
      o.w = v * (0.2 + r() * 0.12);
    } else {
      o.w = 44;
      o.h = 20;
      o.b = 64;
    }
    out.push(o);
    last = k;
    // En bit in på banan krymper luckorna tills ingen klarar sig, så att varje löpning tar slut.
    const shrink = Math.max(0.25, 1 - Math.max(0, x - shrinkFrom) / 16000);
    x += o.w + v * (0.68 + Math.max(0.08, 0.42 - p * 0.34) + r() * (0.7 - p * 0.45)) * shrink;
  }
  return out;
}

export function makeCrates(seed: number, track: Hurdle[], easy: boolean): Crate[] {
  const r = rng(seed + 7777);
  const out: Crate[] = [];
  let next = 900;
  for (const o of track) {
    if (o.x < next || o.k === "plan" || o.k === "penna") continue;
    out.push({ x: o.x + o.w / 2 - BOX / 2, s: SABOTAGES[Math.floor(r() * SABOTAGES.length)] });
    next = o.x + speed(o.x, easy) * (3.5 + r() * 2.5);
  }
  return out;
}

export interface Runner {
  x: number;
  y: number;
  vy: number;
  /** Antal steg sedan start (120 per sekund). */
  t: number;
  ground: boolean;
  buffer: number;
  coyote: number;
  cut: boolean;
  dead: boolean;
  why: HurdleKind | null;
  landedAt: number;
  jumpedAt: number;
  i: number;
}

export function newRunner(): Runner {
  return { x: 0, y: 0, vy: 0, t: 0, ground: true, buffer: 0, coyote: 0, cut: false, dead: false, why: null, landedAt: 0, jumpedAt: -1, i: 0 };
}

const JUMP_V = 790;
const GRAVITY = 2450;
const CUT = 0.55;

/** Ett steg. press = precis tryckt, held = hålls nere (håll längre, hoppa högre). */
export function step(s: Runner, track: Hurdle[], press: boolean, held: boolean, easy: boolean): void {
  if (s.dead) return;
  s.t++;
  s.x += speed(s.x, easy) * DT;
  s.buffer = press ? 0.12 : Math.max(0, s.buffer - DT);
  while (track[s.i] && track[s.i].x + track[s.i].w < s.x - 40) s.i++;
  let pit = false;
  for (let j = s.i; j < s.i + 4 && track[j]; j++) {
    const o = track[j];
    if (o.k === "hal" && s.x > o.x + 5 && s.x < o.x + o.w - 5) pit = true;
  }
  if (s.ground && pit) s.ground = false;
  s.coyote = s.ground ? 0.06 : Math.max(0, s.coyote - DT);
  if (s.buffer > 0 && s.coyote > 0 && s.y > -8) {
    s.vy = JUMP_V;
    s.ground = false;
    s.buffer = s.coyote = 0;
    s.cut = false;
    s.jumpedAt = s.t;
  }
  if (!s.ground) {
    if (!held && !s.cut && s.vy > 0) {
      s.vy *= CUT;
      s.cut = true;
    }
    s.vy -= GRAVITY * DT;
    s.y += s.vy * DT;
    if (s.y <= 0 && s.vy < 0 && !pit && s.y > -14) {
      s.y = 0;
      s.vy = 0;
      s.ground = true;
      s.landedAt = s.t;
    }
    if (s.y < -34) {
      s.dead = true;
      s.why = "hal";
      return;
    }
  }
  for (let j = s.i; j < s.i + 4 && track[j]; j++) {
    const o = track[j];
    if (o.k === "hal") continue;
    if (s.x + PLAYER_W / 2 > o.x + 4 && s.x - PLAYER_W / 2 < o.x + o.w - 4 && s.y < o.b + o.h - 4 && s.y + PLAYER_H > o.b + 3) {
      s.dead = true;
      s.why = o.k;
      return;
    }
  }
}

/** Höjden i ett hopp som började i steg `at` och släpptes i steg `cut`. För de andra lagens figurer. */
export function jumpHeight(at: number, cut: number | null, now: number): number {
  let y = 0;
  let vy = JUMP_V;
  for (let t = at; t <= now; t++) {
    if (t === cut && vy > 0) vy *= CUT;
    vy -= GRAVITY * DT;
    y += vy * DT;
    if (y <= 0) return 0;
  }
  return y;
}

export const metres = (x: number) => Math.floor(x / PX_PER_M);

export function hitsCrate(s: Runner, c: Crate): boolean {
  return s.x + PLAYER_W / 2 > c.x && s.x - PLAYER_W / 2 < c.x + BOX && s.y + PLAYER_H + 4 > BOX_Y && s.y < BOX_Y + BOX;
}

/** Lägger en badanka i nästa lucka utanför bild som är stor nog att landa och hoppa igen i. */
export function addDuck(track: Hurdle[], x: number, easy: boolean): boolean {
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i];
    const b = track[i + 1];
    const end = a.x + a.w;
    const gap = b.x - end;
    if (end < x + 430 || a.k === "plan" || b.k === "plan" || a.k === "anka" || b.k === "anka" || gap < speed(end, easy) * 1.05) continue;
    track.splice(i + 1, 0, { k: "anka", x: end + gap / 2 - 16, w: 32, h: 24, b: 0, c: 0 });
    return true;
  }
  return false;
}
