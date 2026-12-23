import { byId, captainTeam, endRound, fail, ms, pick, SECONDS, teamIds, type Ctx } from "../game";
import { replay } from "../push";
import type { Bank, GameState, PushRound, PushView } from "../types";

/** Placeringspoäng, som i Ping-pong och Girig. */
export const PUSH_PLACE_POINTS = [4, 2, 1, 0];
export const PUSH_ROOMS = 3;
/** Långt fler drag än någon hinner göra. Skyddar servern mot orimliga meddelanden. */
const MAX_MOVES = 5000;

export function startPush(s: GameState, ctx: Ctx): void {
  const set = pick(ctx.bank.rooms, s, ctx);
  s.round = {
    kind: "knuffrummen",
    setId: set.id,
    step: "count",
    startedAt: 0,
    teams: Object.fromEntries(teamIds(s).map((id) => [id, { moves: "", at: [] }])),
  };
  s.deadline = ctx.now + ms(SECONDS.pushCount);
}

/**
 * Kaptenens alla drag i rummet hittills. Servern spelar upp dem från början, så att
 * Ångra bara är en kortare sträng och ingen kan ta sig ut utan att ha löst rummet.
 */
export function pushMoves(s: GameState, playerId: string, room: number, moves: string, ctx: Ctx): void {
  const teamId = captainTeam(s, playerId);
  const r = s.round;
  // Drag som var på väg när tiden tog slut eller när rummet redan var klart är inget fel.
  if (s.phase !== "round" || r?.kind !== "knuffrummen" || r.step !== "play") return;
  const t = r.teams[teamId];
  if (!t || room !== t.at.length || room >= PUSH_ROOMS) return;
  if (typeof moves !== "string" || moves.length > MAX_MOVES) fail("Ogiltiga drag.");
  const result = replay(byId(ctx.bank.rooms, r.setId).rooms[room].rows, moves);
  if (!result) fail("Ogiltiga drag.");
  t.moves = moves;
  if (!result.out) return;
  t.moves = "";
  t.at.push(ctx.now - r.startedAt);
  if (t.at.length < PUSH_ROOMS) return;
  if (Object.values(r.teams).every((x) => x.at.length >= PUSH_ROOMS)) return finish(s, r);
  // Första laget är ute: de andra får en kort stund till.
  s.deadline = Math.min(s.deadline ?? Infinity, ctx.now + ms(SECONDS.pushLast));
}

function finish(s: GameState, r: PushRound): void {
  r.step = "done";
  s.deadline = null;
}

/** Flest klarade rum först, sedan den som var snabbast ut ur sitt senaste rum. Inget klarat rum ger 0. */
export function pushPlacement(at: Record<string, number[]>): Record<string, number> {
  const last = (a: number[]) => a[a.length - 1] ?? 0;
  const out: Record<string, number> = {};
  for (const [id, a] of Object.entries(at)) {
    const better = Object.values(at).filter((b) => b.length > a.length || (b.length === a.length && last(b) < last(a))).length;
    out[id] = a.length ? (PUSH_PLACE_POINTS[better] ?? 0) : 0;
  }
  return out;
}

const times = (r: PushRound) => Object.fromEntries(Object.entries(r.teams).map(([id, t]) => [id, t.at]));

export function pushDeadline(s: GameState, r: PushRound, ctx: Ctx): void {
  if (r.step === "count") {
    r.step = "play";
    r.startedAt = ctx.now;
    s.deadline = ctx.now + ms(SECONDS.pushPlay);
    return;
  }
  if (r.step === "play") return finish(s, r);
  endRound(s, "knuffrummen", pushPlacement(times(r)), ctx);
}

export function pushView(r: PushRound, myTeam: string | null, bank: Bank): PushView {
  const mine = myTeam ? r.teams[myTeam] : undefined;
  const room = mine && mine.at.length < PUSH_ROOMS ? byId(bank.rooms, r.setId).rooms[mine.at.length] : undefined;
  return {
    kind: "knuffrummen",
    step: r.step,
    total: PUSH_ROOMS,
    // De andra lagens rum och drag skickas aldrig, eftersom alla löser samma rum.
    room: room && r.step !== "count" ? { index: mine!.at.length, rows: room.rows, moves: mine!.moves } : undefined,
    solution: r.step === "done" ? room?.sol : undefined,
    at: times(r),
    placement: r.step === "done" ? pushPlacement(times(r)) : undefined,
  };
}
