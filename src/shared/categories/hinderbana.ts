import { captainOf, endRound, fail, ms, player, SECONDS, teamIds, teamMembers, type Ctx } from "../game";
import { distanceAt, makeCrates, makeTrack, metres } from "../hurdle";
import type { GameState, HurdleRound, HurdleView } from "../types";
import { teamSize } from "./flocken";

/** Två löpningar per lag. Den längsta räknas. */
export const HURDLE_HEATS = 2;
/** Placeringspoäng efter lagets längsta löpning, som i Ping-pong. */
export const HURDLE_PLACE_POINTS = [4, 2, 1, 0];
/** Mobilernas klockor kan skilja lite från serverns. */
const SLACK_SECONDS = 1;

function round(s: GameState): HurdleRound {
  if (s.phase !== "round" || s.round?.kind !== "hinderbana") fail("Det är ingen hinderbana just nu.");
  return s.round;
}

/** Kaptenen springer först och nästa i laget tar andra löpningen. */
export function startHurdle(s: GameState): void {
  const lineup: Record<string, string[]> = {};
  const results: Record<string, number[]> = {};
  for (const id of teamIds(s)) {
    const members = teamMembers(s, id);
    const ci = Math.max(0, members.findIndex((m) => m.id === captainOf(s, id)));
    lineup[id] = Array.from({ length: HURDLE_HEATS }, (_, h) => members[(ci + h) % members.length].id);
    results[id] = [];
  }
  s.round = {
    kind: "hinderbana",
    step: "ready",
    heat: 0,
    lineup,
    ready: [],
    seed: 0,
    easy: !!s.settings.kids,
    startAt: 0,
    out: {},
    usedCrates: {},
    events: [],
    results,
  };
  s.deadline = null;
}

function newSeed(ctx: Ctx): number {
  return 1 + Math.floor(ctx.rand() * 1_000_000);
}

/** Spelarens lag, och kontroll att det är hen som springer just nu. */
function runnerTeam(s: GameState, r: HurdleRound, playerId: string): string {
  const teamId = player(s, playerId).teamId;
  if (!teamId || r.lineup[teamId]?.[r.heat] !== playerId) fail("Det är någon annan i laget som springer nu.");
  return teamId;
}

export function isRunning(s: GameState, playerId: string): string | null {
  const r = s.round;
  if (s.phase !== "round" || r?.kind !== "hinderbana" || r.step !== "run") return null;
  const teamId = s.players.find((p) => p.id === playerId)?.teamId;
  return teamId && r.lineup[teamId]?.[r.heat] === playerId && !(teamId in r.out) ? teamId : null;
}

/** Löparen har telefonen och är redo. När alla är redo börjar nedräkningen. */
export function hurdleReady(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "ready") fail("Löpningen har redan börjat.");
  const teamId = runnerTeam(s, r, playerId);
  if (!r.ready.includes(teamId)) r.ready.push(teamId);
  if (Object.keys(r.lineup).every((id) => r.ready.includes(id))) startRun(s, r, ctx);
}

function startRun(s: GameState, r: HurdleRound, ctx: Ctx): void {
  r.step = "run";
  r.seed = newSeed(ctx);
  r.startAt = ctx.now + ms(SECONDS.hurdleCountdown);
  r.out = {};
  r.usedCrates = {};
  r.events = [];
  s.deadline = r.startAt + ms(SECONDS.hurdleRun);
}

const elapsed = (r: HurdleRound, ctx: Ctx) => (ctx.now - r.startAt) / 1000 + SLACK_SECONDS;

/** Löparen har åkt ut. Längden kan aldrig bli längre än vad tiden räcker till. */
export function hurdleOut(s: GameState, playerId: string, m: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "run") fail("Löpningen är redan slut.");
  const teamId = runnerTeam(s, r, playerId);
  if (teamId in r.out) return;
  if (!Number.isFinite(m)) fail("Ogiltig längd.");
  r.out[teamId] = Math.min(Math.max(0, Math.floor(m)), metres(distanceAt(elapsed(r, ctx), r.easy)));
  if (Object.keys(r.lineup).every((id) => id in r.out)) endHeat(s, r);
}

/** Skickar sabotaget från en låda på banan till ett annat lag. Varje låda ger ett sabotage per lag. */
export function hurdleSend(s: GameState, playerId: string, crate: number, target: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "run") fail("Löpningen är redan slut.");
  const teamId = runnerTeam(s, r, playerId);
  if (teamId in r.out) fail("Ni har redan åkt ut.");
  if (target === teamId || !(target in r.lineup)) fail("Välj ett annat lag.");
  if (target in r.out) fail("Det laget har redan åkt ut.");
  const used = (r.usedCrates[teamId] ??= []);
  const c = makeCrates(r.seed, makeTrack(r.seed, r.easy), r.easy)[crate];
  if (!c || used.includes(crate) || c.x > distanceAt(elapsed(r, ctx), r.easy)) fail("Den lådan har ni inte.");
  used.push(crate);
  r.events.push({ id: r.events.length, s: c.s, from: teamId, to: target });
}

function endHeat(s: GameState, r: HurdleRound): void {
  // Den som inte hört av sig (tappat nätet) får 0 meter i den här löpningen.
  for (const id of Object.keys(r.lineup)) r.results[id].push(r.out[id] ?? 0);
  s.deadline = null;
  if (r.heat + 1 >= HURDLE_HEATS) r.step = "done";
  else {
    r.heat++;
    r.ready = [];
    r.step = "ready";
  }
}

/** Längst löpning ger 4, tvåan 2 och trean 1. Lika långt delar den högre placeringen. */
export function hurdlePlacement(results: Record<string, number[]>): Record<string, number> {
  const best = Object.entries(results).map(([id, list]) => [id, Math.max(0, ...list)] as const);
  return Object.fromEntries(
    best.map(([id, m]) => [id, m > 0 ? (HURDLE_PLACE_POINTS[best.filter(([, o]) => o > m).length] ?? 0) : 0]),
  );
}

export function hurdleDeadline(s: GameState, r: HurdleRound, ctx: Ctx): void {
  if (r.step === "ready") return startRun(s, r, ctx);
  if (r.step === "run") return endHeat(s, r);
  endRound(s, "hinderbana", hurdlePlacement(r.results), ctx);
}

export function hurdleView(s: GameState, r: HurdleRound): HurdleView {
  const runners: Record<string, string> = {};
  const shared: HurdleView["shared"] = {};
  for (const [id, line] of Object.entries(r.lineup)) {
    runners[id] = line[r.heat];
    const size = teamSize(s, id);
    if (size > teamMembers(s, id).length) shared[id] = r.heat % size;
  }
  return {
    kind: "hinderbana",
    step: r.step,
    heat: r.heat,
    heats: HURDLE_HEATS,
    runners,
    shared,
    ready: r.ready,
    // Banan är hemlig tills löpningen börjar.
    seed: r.step === "run" ? r.seed : 0,
    easy: r.easy,
    startAt: r.startAt,
    out: r.out,
    events: r.events,
    results: r.results,
    placement: r.step === "done" ? hurdlePlacement(r.results) : undefined,
  };
}
