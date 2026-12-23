import { captainOf, endRound, fail, ms, player, SECONDS, teamIds, teamMembers, type Ctx } from "../game";
import { MAPS, newWorld, stepWorld } from "../tag";
import type { GameState, TagRound, TagView } from "../types";
import { teamSize } from "./flocken";

/** Två lag: bäst av tre rundor, med placeringspoäng som i de andra kategorierna. */
export const TAG_WINS = 2;
export const TAG_DUEL_POINTS = [4, 2];
/** Tre eller fyra lag: två rundor, med poäng efter placeringen i varje runda. */
export const TAG_HEATS = 2;
export const TAG_PLACE_POINTS = [4, 2, 1, 0];

function round(s: GameState): TagRound {
  if (s.phase !== "round" || s.round?.kind !== "datten") fail("Datten spelas inte just nu.");
  return s.round;
}

const maxHeats = (teams: number) => (teams === 2 ? TAG_WINS * 2 - 1 : TAG_HEATS);

/** Kaptenen springer först, och sedan byter laget löpare varje runda. */
export function startTag(s: GameState, ctx: Ctx): void {
  const lineup: Record<string, string[]> = {};
  for (const id of teamIds(s)) {
    const members = teamMembers(s, id);
    const first = Math.max(0, members.findIndex((m) => m.id === captainOf(s, id)));
    lineup[id] = Array.from({ length: maxHeats(teamIds(s).length) }, (_, h) => members[(first + h) % members.length].id);
  }
  s.round = {
    kind: "datten",
    step: "ready",
    heat: 0,
    lineup,
    ready: [],
    firstMap: Math.floor(ctx.rand() * MAPS.length),
    seed: 0,
    startAt: 0,
    placings: [],
  };
  s.deadline = null;
}

/** Laget vars löpare är spelaren just nu, eller null. */
export function tagTeamOf(r: TagRound, playerId: string): string | null {
  return Object.keys(r.lineup).find((id) => r.lineup[id][r.heat] === playerId) ?? null;
}

export const tagMap = (r: TagRound) => (r.firstMap + r.heat) % MAPS.length;

/** Rundan som pågår, om någon. Servern räknar den i minnet. */
export function liveTag(s: GameState | null): TagRound | null {
  return s?.phase === "round" && s.round?.kind === "datten" && s.round.step === "run" ? s.round : null;
}

/** Löparen har telefonen och är redo. När alla är redo börjar rundan. */
export function tagReady(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "ready") fail("Rundan har redan börjat.");
  const teamId = player(s, playerId).teamId;
  if (!teamId || tagTeamOf(r, playerId) !== teamId) fail("Det är någon annan i laget som springer nu.");
  if (!r.ready.includes(teamId)) r.ready.push(teamId);
  if (Object.keys(r.lineup).every((id) => r.ready.includes(id))) startRun(s, r, ctx);
}

function startRun(s: GameState, r: TagRound, ctx: Ctx): void {
  r.step = "run";
  r.seed = 1 + Math.floor(ctx.rand() * 1_000_000);
  r.startAt = ctx.now;
  s.deadline = ctx.now + ms(SECONDS.tagRun);
}

/** Servern har räknat klart rundan. order är lagen med vinnaren först. */
export function finishTagHeat(s: GameState, order: string[]): void {
  const r = round(s);
  if (r.step !== "run") return;
  r.placings.push(order);
  s.deadline = null;
  const wins = tagTotals(r.placings, order);
  const decided = order.length === 2 ? Math.max(...Object.values(wins)) >= TAG_WINS : r.placings.length >= TAG_HEATS;
  if (decided) r.step = "done";
  else {
    r.heat++;
    r.ready = [];
    r.step = "ready";
  }
}

/** Två lag: vunna rundor. Fler lag: placeringspoäng från alla rundor. */
export function tagTotals(placings: string[][], teams: string[]): Record<string, number> {
  const duel = teams.length === 2;
  return Object.fromEntries(
    teams.map((id) => [id, placings.reduce((sum, order) => sum + (duel ? Number(order[0] === id) : (TAG_PLACE_POINTS[order.indexOf(id)] ?? 0)), 0)]),
  );
}

export function tagPoints(placings: string[][], teams: string[]): Record<string, number> {
  const totals = tagTotals(placings, teams);
  if (teams.length !== 2) return totals;
  return Object.fromEntries(teams.map((id) => [id, TAG_DUEL_POINTS[teams.filter((o) => totals[o] > totals[id]).length]]));
}

export function tagDeadline(s: GameState, r: TagRound, ctx: Ctx): void {
  if (r.step === "ready") return startRun(s, r, ctx);
  if (r.step === "run") {
    // Ska inte hända: servern avslutar rundan själv. Skulle den ha tappats räknas den klart av datorn.
    const ids = Object.keys(r.lineup);
    const w = newWorld(tagMap(r), ids.length, r.seed);
    for (const p of w.p) p.bot = true;
    while (w.phase !== "over") stepWorld(w, []);
    return finishTagHeat(s, w.order.map((i) => ids[i]));
  }
  endRound(s, "datten", tagPoints(r.placings, Object.keys(r.lineup)), ctx);
}

export function tagView(s: GameState, r: TagRound): TagView {
  const ids = Object.keys(r.lineup);
  const shared: Record<string, number> = {};
  for (const id of ids) {
    const phones = teamMembers(s, id).length;
    const size = teamSize(s, id);
    // Delar laget en enda telefon går turen genom hela laget.
    if (phones === 1 && size > 1) shared[id] = r.heat % size;
  }
  return {
    kind: "datten",
    step: r.step,
    heat: r.heat,
    heats: maxHeats(ids.length),
    order: ids,
    runners: Object.fromEntries(ids.map((id) => [id, r.lineup[id][r.heat]])),
    shared,
    ready: r.ready,
    map: tagMap(r),
    startAt: r.startAt,
    placings: r.placings,
    totals: tagTotals(r.placings, ids),
    points: r.step === "done" ? tagPoints(r.placings, ids) : undefined,
  };
}
