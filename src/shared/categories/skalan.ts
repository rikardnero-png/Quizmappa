import { byId, captainOf, endRound, fail, ms, pick, player, SECONDS, teamIds, teamMembers, type Ctx } from "../game";
import type { Bank, GameState, ScaleRound, ScaleView } from "../types";

/** Poäng för lagets gissning efter hur nära talet den hamnar. */
export const SCALE_BANDS: [number, number][] = [
  [3, 4],
  [8, 3],
  [14, 2],
];
/** Rätt högre/lägre ger motståndarlaget 1 poäng. */
export const SCALE_COUNTER = 1;

function round(s: GameState): ScaleRound {
  if (s.phase !== "round" || s.round?.kind !== "skalan") fail("Det är ingen Skalan just nu.");
  return s.round;
}

export function scalePoints(target: number, guess: number): number {
  const d = Math.abs(target - guess);
  for (const [max, p] of SCALE_BANDS) if (d <= max) return p;
  return 0;
}

export function startScale(s: GameState, ctx: Ctx): void {
  const ids = teamIds(s);
  const start = s.chooserIndex % ids.length;
  const order = [...ids.slice(start), ...ids.slice(0, start)];
  const used: string[] = [];
  const turns = order.map((teamId) => {
    const scaleId = pick(ctx.bank.scales, s, ctx, used).id;
    used.push(scaleId);
    const members = teamMembers(s, teamId);
    return { teamId, giver: members.length >= 2 ? captainOf(s, teamId) : null, scaleId, target: 1 + Math.floor(ctx.rand() * 100) };
  });
  const points: Record<string, number> = {};
  for (const id of ids) points[id] = 0;
  s.round = { kind: "skalan", turns, index: 0, step: "clue", guess: null, counter: {}, gained: {}, points };
  s.deadline = ctx.now + ms(SECONDS.scaleClue);
}

/** Ledtrådsgivaren (eller lagets delade telefon) har sagt sin ledtråd: dags för medspelarna att gissa. */
export function scaleClueGiven(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "clue") fail("Ledtråden är redan given.");
  const turn = r.turns[r.index];
  if (player(s, playerId).teamId !== turn.teamId || (turn.giver && turn.giver !== playerId)) fail("Det är ledtrådsgivaren som trycker.");
  toGuess(s, r, ctx);
}

function toGuess(s: GameState, r: ScaleRound, ctx: Ctx): void {
  r.step = "guess";
  s.deadline = ctx.now + ms(SECONDS.scaleGuess);
}

/** Laget (inte den som gav ledtråden) låser sin gissning. */
export function scaleGuess(s: GameState, playerId: string, value: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "guess") fail("Det är inte dags att gissa.");
  const turn = r.turns[r.index];
  if (player(s, playerId).teamId !== turn.teamId) fail("Det är ett annat lag som gissar.");
  if (turn.giver === playerId) fail("Du gav ledtråden. Låt laget gissa.");
  if (!Number.isInteger(value) || value < 1 || value > 100) fail("Välj ett tal mellan 1 och 100.");
  r.guess = value;
  r.step = "counter";
  s.deadline = ctx.now + ms(SECONDS.scaleCounter);
}

export function scaleCounter(s: GameState, playerId: string, dir: "higher" | "lower", ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "counter") fail("Det är inte dags att säga högre eller lägre.");
  const teamId = player(s, playerId).teamId;
  const turn = r.turns[r.index];
  if (!teamId || teamId === turn.teamId) fail("Det är motståndarna som säger högre eller lägre.");
  if (r.counter[teamId]) fail("Ert lag har redan svarat.");
  if (dir !== "higher" && dir !== "lower") fail("Ogiltigt svar.");
  r.counter[teamId] = dir;
  if (teamIds(s).every((id) => id === turn.teamId || r.counter[id])) result(s, r);
}

function result(s: GameState, r: ScaleRound): void {
  const turn = r.turns[r.index];
  const gained: Record<string, number> = {};
  if (r.guess !== null) {
    gained[turn.teamId] = scalePoints(turn.target, r.guess);
    for (const [id, dir] of Object.entries(r.counter)) {
      const right = (dir === "higher" && turn.target > r.guess) || (dir === "lower" && turn.target < r.guess);
      gained[id] = right ? SCALE_COUNTER : 0;
    }
  }
  for (const [id, p] of Object.entries(gained)) r.points[id] = (r.points[id] ?? 0) + p;
  r.gained = gained;
  r.step = "result";
  s.deadline = null;
}

export function scaleDeadline(s: GameState, r: ScaleRound, ctx: Ctx): void {
  if (r.step === "clue") return toGuess(s, r, ctx);
  if (r.step === "guess" || r.step === "counter") return result(s, r);
  if (r.step === "result") {
    if (r.index + 1 >= r.turns.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    r.step = "clue";
    r.guess = null;
    r.counter = {};
    r.gained = {};
    s.deadline = ctx.now + ms(SECONDS.scaleClue);
    return;
  }
  endRound(s, "skalan", { ...r.points }, ctx);
}

export function scaleView(s: GameState, r: ScaleRound, playerId: string | null, bank: Bank): ScaleView {
  const turn = r.turns[r.index];
  const scale = byId(bank.scales, turn.scaleId);
  const me = playerId ? s.players.find((p) => p.id === playerId) : undefined;
  // Delar laget telefon får telefonen talet (den visas bakom en knapp för ledtrådsgivaren).
  const seesTarget =
    r.step === "result" || (!!playerId && (turn.giver === playerId || (turn.giver === null && me?.teamId === turn.teamId && r.step === "clue")));
  return {
    kind: "skalan",
    step: r.step,
    index: r.index,
    total: r.turns.length,
    teamId: turn.teamId,
    giver: turn.giver,
    left: scale.left,
    right: scale.right,
    target: seesTarget ? turn.target : undefined,
    guess: r.guess,
    counter: r.counter,
    gained: r.step === "result" ? r.gained : undefined,
    points: r.points,
  };
}
