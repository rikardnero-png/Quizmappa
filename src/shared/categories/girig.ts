import { captainTeam, endRound, fail, ms, SECONDS, teamIds, type Ctx } from "../game";
import type { GameState, GreedRound, GreedView } from "../types";

/**
 * Fem rundor med tre tal var. Mellan näst sista och sista talet skiljer det 20,
 * så det högsta talet lockar mest (Rikards val 2026-12-20).
 */
export const GREED_NUMBERS: number[][] = [
  [10, 20, 40],
  [30, 40, 60],
  [50, 60, 80],
  [70, 80, 100],
  [90, 100, 120],
];

/** Placeringspoäng efter potterna, som i Ping-pong. */
export const GREED_PLACE_POINTS = [4, 2, 1, 0];

function round(s: GameState): GreedRound {
  if (s.phase !== "round" || s.round?.kind !== "girig") fail("Det är ingen Girig just nu.");
  return s.round;
}

function emptyPicks(s: GameState): Record<string, number | null> {
  return Object.fromEntries(teamIds(s).map((id) => [id, null]));
}

export function startGreed(s: GameState, ctx: Ctx): void {
  const pots: Record<string, number> = {};
  for (const id of teamIds(s)) pots[id] = 0;
  s.round = { kind: "girig", index: 0, step: "talk", picks: emptyPicks(s), gained: {}, pots };
  s.deadline = ctx.now + ms(SECONDS.greedTalk);
}

/** Kaptenen låser lagets tal (index 0–2 i rundans tal). Går att ändra tills alla låst. */
export function greedPick(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "lock") fail("Det är inte dags att låsa än.");
  const teamId = captainTeam(s, playerId);
  if (!Number.isInteger(option) || option < 0 || option >= GREED_NUMBERS[r.index].length) fail("Ogiltigt tal.");
  if (r.picks[teamId] !== null && r.picks[teamId] !== undefined) fail("Ni har redan låst ert tal.");
  r.picks[teamId] = option;
  if (teamIds(s).every((id) => r.picks[id] !== null && r.picks[id] !== undefined)) result(s, r);
}

/** Bara lag som är ensamma om sitt tal får talet i potten. */
export function greedGains(picks: Record<string, number | null>, numbers: number[]): Record<string, number> {
  const count = new Map<number, number>();
  for (const p of Object.values(picks)) if (p !== null) count.set(p, (count.get(p) ?? 0) + 1);
  const gained: Record<string, number> = {};
  for (const [id, p] of Object.entries(picks)) gained[id] = p !== null && count.get(p) === 1 ? numbers[p] : 0;
  return gained;
}

function result(s: GameState, r: GreedRound): void {
  r.gained = greedGains(r.picks, GREED_NUMBERS[r.index]);
  for (const [id, n] of Object.entries(r.gained)) r.pots[id] = (r.pots[id] ?? 0) + n;
  r.step = "result";
  s.deadline = null;
}

/** Placeringspoäng: störst pott 4, tvåan 2, trean 1. Lika pott delar den högre placeringen. Tom pott ger 0. */
export function greedPlacement(pots: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, pot] of Object.entries(pots)) {
    const better = Object.values(pots).filter((p) => p > pot).length;
    out[id] = pot > 0 ? (GREED_PLACE_POINTS[better] ?? 0) : 0;
  }
  return out;
}

export function greedDeadline(s: GameState, r: GreedRound, ctx: Ctx): void {
  if (r.step === "talk") {
    r.step = "lock";
    s.deadline = ctx.now + ms(SECONDS.greedLock);
    return;
  }
  if (r.step === "lock") return result(s, r);
  if (r.step === "result") {
    if (r.index + 1 >= GREED_NUMBERS.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    r.picks = emptyPicks(s);
    r.gained = {};
    r.step = "talk";
    s.deadline = ctx.now + ms(SECONDS.greedTalk);
    return;
  }
  endRound(s, "girig", greedPlacement(r.pots), ctx);
}

export function greedView(s: GameState, r: GreedRound, myTeam: string | null): GreedView {
  const open = r.step === "result" || r.step === "done";
  const locked: Record<string, boolean> = {};
  for (const id of teamIds(s)) locked[id] = r.picks[id] !== null && r.picks[id] !== undefined;
  return {
    kind: "girig",
    step: r.step,
    index: r.index,
    total: GREED_NUMBERS.length,
    numbers: GREED_NUMBERS[r.index],
    locked,
    myPick: myTeam ? (r.picks[myTeam] ?? null) : null,
    // De andra lagens tal visas först när alla har låst.
    picks: open ? { ...r.picks } : undefined,
    gained: open ? { ...r.gained } : undefined,
    pots: r.pots,
    placement: r.step === "done" ? greedPlacement(r.pots) : undefined,
  };
}
