import { byId, captainTeam, endRound, fail, ms, SECONDS, teamIds, type Ctx } from "../game";
import { matches, normalize } from "../text";
import type { Bank, GameState, PercentLevel, PercentPuzzle, PercentRound, PercentView } from "../types";

export const PERCENT_QUESTIONS = 2;
/** Bonus till det lag som svarar rätt snabbast på varje fråga. */
export const PERCENT_FIRST_BONUS = 1;
export const PERCENT_POINTS: Record<PercentLevel, number> = { 90: 1, 50: 2, 10: 3, 1: 6 };
const LEVELS: PercentLevel[] = [90, 50, 10, 1];

function round(s: GameState): PercentRound {
  if (s.phase !== "round" || s.round?.kind !== "procenten") fail("Det är ingen Procenten just nu.");
  return s.round;
}

/** Lagen turas om att välja svårighet: varje lag väljer minst en gång (2–4 frågor). */
export function percentQuestions(teamCount: number): number {
  return Math.min(4, Math.max(2, teamCount));
}

export function percentChooser(r: PercentRound): string {
  const order = r.order ?? Object.keys(r.teams);
  return order[r.question % order.length];
}

export function startProcenten(s: GameState, ctx: Ctx): void {
  const teams: PercentRound["teams"] = {};
  const ids = teamIds(s);
  for (const id of ids) teams[id] = { level: null, puzzleId: null, answer: null, correct: null, total: 0 };
  const shift = Math.floor(ctx.rand() * ids.length);
  const order = [...ids.slice(shift), ...ids.slice(0, shift)];
  s.round = { kind: "procenten", question: 0, step: "level", teams, answerStart: null, questions: percentQuestions(ids.length), order };
  s.deadline = ctx.now + ms(SECONDS.percentLevel);
}

export function percentLevel(s: GameState, playerId: string, level: PercentLevel, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "level") fail("Det är inte dags att välja svårighet.");
  if (!LEVELS.includes(level)) fail("Ogiltig svårighet.");
  const teamId = captainTeam(s, playerId);
  if (teamId !== percentChooser(r)) fail("Det är ett annat lag som väljer svårighet den här gången.");
  assignPuzzle(s, r, level, ctx);
}

/** Alla lag får samma fråga på den nivå som valdes. */
function assignPuzzle(s: GameState, r: PercentRound, level: PercentLevel, ctx: Ctx): void {
  const pool = ctx.bank.puzzles.filter((p) => p.level === level);
  const fresh = pool.filter((p) => !s.used.includes(p.id));
  const choices = fresh.length ? fresh : pool;
  if (!choices.length) fail("Frågebanken är tom.");
  const p = choices[Math.floor(ctx.rand() * choices.length)];
  s.used.push(p.id);
  for (const t of Object.values(r.teams)) {
    t.level = level;
    t.puzzleId = p.id;
    t.answer = null;
    t.answeredAt = null;
    t.correct = null;
    t.bonus = false;
  }
  r.step = "answer";
  r.answerStart = ctx.now;
  s.deadline = ctx.now + ms(SECONDS.percentAnswer);
}

export function isPercentCorrect(p: PercentPuzzle, guess: string): boolean {
  const num = (x: string) => Number(x.replace(/\s/g, "").replace(",", "."));
  const g = num(guess);
  const a = num(p.answer);
  if (Number.isFinite(a) && /\d/.test(guess) && Number.isFinite(g)) return g === a;
  const accepted = [p.answer, ...(p.accept ?? [])];
  if (p.exact) return accepted.some((x) => normalize(x).replace(/ /g, "") === normalize(guess).replace(/ /g, ""));
  return accepted.some((x) => normalize(x).replace(/ /g, "") === normalize(guess).replace(/ /g, "")) || matches(guess, accepted.filter((x) => !/\d/.test(x)));
}

export function percentAnswer(s: GameState, playerId: string, text: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "answer") fail("Det är inte dags att svara.");
  const teamId = captainTeam(s, playerId);
  const t = r.teams[teamId];
  if (t.answer !== null) fail("Ni har redan svarat.");
  const clean = text.trim().slice(0, 40);
  if (!clean) fail("Skriv ert svar först.");
  t.answer = clean;
  t.answeredAt = ctx.now;
  if (Object.values(r.teams).every((x) => x.answer !== null)) reveal(s, r, ctx);
}

function reveal(s: GameState, r: PercentRound, ctx: Ctx): void {
  for (const t of Object.values(r.teams)) {
    const p = byId(ctx.bank.puzzles, t.puzzleId!);
    t.correct = t.answer !== null && isPercentCorrect(p, t.answer);
    t.bonus = false;
    if (t.correct) t.total += PERCENT_POINTS[t.level!];
  }
  // Bonus till laget som svarade rätt först, men bara om minst två lag svarade rätt.
  const right = Object.values(r.teams)
    .filter((t) => t.correct && t.answeredAt != null)
    .sort((a, b) => a.answeredAt! - b.answeredAt!);
  const firstRight = right.length >= 2 ? right[0] : undefined;
  if (firstRight) {
    firstRight.bonus = true;
    firstRight.total += PERCENT_FIRST_BONUS;
  }
  r.step = "reveal";
  s.deadline = null;
}

export function percentDeadline(s: GameState, r: PercentRound, ctx: Ctx): void {
  if (r.step === "level") return assignPuzzle(s, r, 90, ctx);
  if (r.step === "answer") return reveal(s, r, ctx);
  // Fortsätt efter att svaren visats.
  if (r.question + 1 < (r.questions ?? PERCENT_QUESTIONS)) {
    r.question++;
    for (const t of Object.values(r.teams)) {
      t.level = null;
      t.puzzleId = null;
      t.answer = null;
      t.answeredAt = null;
      t.correct = null;
      t.bonus = false;
    }
    r.step = "level";
    s.deadline = ctx.now + ms(SECONDS.percentLevel);
    return;
  }
  const deltas: Record<string, number> = {};
  for (const [id, t] of Object.entries(r.teams)) deltas[id] = t.total;
  endRound(s, "procenten", deltas, ctx);
}

export function percentView(r: PercentRound, myTeam: string | null, bank: Bank): PercentView {
  const reveal = r.step === "reveal";
  const teams: PercentView["teams"] = {};
  for (const [id, t] of Object.entries(r.teams)) {
    const mine = id === myTeam;
    const p = t.puzzleId ? byId(bank.puzzles, t.puzzleId) : null;
    teams[id] = {
      level: t.level,
      hasLevel: t.level !== null,
      puzzle: p ? p.question : undefined,
      answer: mine || reveal ? t.answer : undefined,
      hasAnswered: t.answer !== null,
      correct: reveal ? t.correct : undefined,
      correctAnswer: reveal && p ? p.answer : undefined,
      bonus: reveal ? !!t.bonus : undefined,
      seconds: reveal && t.answeredAt != null && r.answerStart != null ? Math.round((t.answeredAt - r.answerStart) / 1000) : null,
      total: t.total,
    };
  }
  return { kind: "procenten", step: r.step, question: r.question, total: r.questions ?? PERCENT_QUESTIONS, chooser: percentChooser(r), teams };
}
