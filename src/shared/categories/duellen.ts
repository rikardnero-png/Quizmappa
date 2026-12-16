import { byId, captainOf, endRound, fail, ms, pick, player, SECONDS, teamIds, type Ctx } from "../game";
import type { Bank, DuelRound, DuelView, GameState } from "../types";

export const DUEL_QUESTIONS = 5;
export const DUEL_POINTS = 3;

function round(s: GameState): DuelRound {
  if (s.phase !== "round" || s.round?.kind !== "duellen") fail("Det är ingen duell just nu.");
  return s.round;
}

/** Lagens kaptener i den här omgången möts i duellen. */
export function startDuel(s: GameState, ctx: Ctx): void {
  const questions: string[] = [];
  for (let i = 0; i < DUEL_QUESTIONS; i++) questions.push(pick(ctx.bank.trivia, s, ctx, questions).id);
  const duelists: Record<string, string> = {};
  const wins: Record<string, number> = {};
  for (const id of teamIds(s)) {
    duelists[id] = captainOf(s, id)!;
    wins[id] = 0;
  }
  s.round = { kind: "duellen", questions, index: 0, step: "question", duelists, wins, locked: [], winner: null };
  s.deadline = ctx.now + ms(SECONDS.duelQuestion);
}

export function duelAnswer(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "question") fail("Det är inte dags att svara.");
  const teamId = player(s, playerId).teamId;
  if (!teamId || r.duelists[teamId] !== playerId) fail("Det är bara duellanterna som svarar.");
  if (r.locked.includes(teamId)) fail("Du svarade fel och får inte svara igen på den här frågan.");
  const q = byId(ctx.bank.trivia, r.questions[r.index]);
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail("Ogiltigt svar.");
  if (option === q.correct) {
    r.winner = teamId;
    r.wins[teamId]++;
    return result(s, r);
  }
  r.locked.push(teamId);
  if (Object.keys(r.duelists).every((id) => r.locked.includes(id))) result(s, r);
  void ctx;
}

function result(s: GameState, r: DuelRound): void {
  r.step = "result";
  s.deadline = null;
}

/** Klart när alla frågor är spelade, eller när ingen längre kan komma ikapp ledaren. */
function decided(r: DuelRound): boolean {
  const left = r.questions.length - (r.index + 1);
  const scores = Object.values(r.wins).sort((a, b) => b - a);
  return left === 0 || (scores.length > 1 && scores[0] > scores[1] + left);
}

export function duelWinners(r: DuelRound): string[] {
  const best = Math.max(...Object.values(r.wins));
  if (best === 0) return [];
  return Object.keys(r.wins).filter((id) => r.wins[id] === best);
}

export function duelDeadline(s: GameState, r: DuelRound, ctx: Ctx): void {
  if (r.step === "question") return result(s, r);
  if (r.step === "result") {
    if (decided(r)) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    r.locked = [];
    r.winner = null;
    r.step = "question";
    s.deadline = ctx.now + ms(SECONDS.duelQuestion);
    return;
  }
  const deltas: Record<string, number> = {};
  for (const id of duelWinners(r)) deltas[id] = DUEL_POINTS;
  endRound(s, "duellen", deltas, ctx);
}

export function duelView(r: DuelRound, bank: Bank): DuelView {
  const q = byId(bank.trivia, r.questions[r.index]);
  return {
    kind: "duellen",
    step: r.step,
    index: r.index,
    total: r.questions.length,
    question: q.question,
    options: q.options,
    correct: r.step === "question" ? undefined : q.correct,
    duelists: r.duelists,
    wins: r.wins,
    locked: r.locked,
    winner: r.winner,
  };
}
