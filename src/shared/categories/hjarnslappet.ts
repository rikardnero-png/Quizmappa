import { byId, captainTeam, endRound, fail, ms, pick, SECONDS, teamIds, type Ctx } from "../game";
import type { Bank, BrainRound, BrainView, GameState } from "../types";

export const BRAIN_QUESTIONS = 5;

function round(s: GameState): BrainRound {
  if (s.phase !== "round" || s.round?.kind !== "hjarnslappet") fail("Det är inget Hjärnsläpp just nu.");
  return s.round;
}

export function startBrain(s: GameState, ctx: Ctx): void {
  const questions: string[] = [];
  for (let i = 0; i < BRAIN_QUESTIONS; i++) questions.push(pick(ctx.bank.brain, s, ctx, questions).id);
  const answers: BrainRound["answers"] = {};
  for (const id of teamIds(s)) answers[id] = questions.map(() => null);
  s.round = { kind: "hjarnslappet", questions, index: 0, step: "question", answers };
  s.deadline = ctx.now + ms(SECONDS.brainQuestion);
}

export function brainAnswer(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "question") fail("Det är inte dags att svara.");
  const teamId = captainTeam(s, playerId);
  if (r.answers[teamId][r.index] !== null) fail("Ni har redan svarat.");
  const q = byId(ctx.bank.brain, r.questions[r.index]);
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail("Ogiltigt svar.");
  r.answers[teamId][r.index] = option;
  if (Object.values(r.answers).every((a) => a[r.index] !== null)) next(s, r, ctx);
}

/** Nästa fråga direkt, utan paus. Efter sista frågan visas alla svar. */
function next(s: GameState, r: BrainRound, ctx: Ctx): void {
  if (r.index + 1 < r.questions.length) {
    r.index++;
    s.deadline = ctx.now + ms(SECONDS.brainQuestion);
  } else {
    r.step = "reveal";
    s.deadline = null;
  }
}

export function brainScore(r: BrainRound, bank: Bank): Record<string, number> {
  const deltas: Record<string, number> = {};
  for (const [id, answers] of Object.entries(r.answers)) {
    deltas[id] = answers.reduce<number>((sum, a, i) => {
      if (a === null) return sum;
      return sum + (a === byId(bank.brain, r.questions[i]).correct ? 1 : -1);
    }, 0);
  }
  return deltas;
}

export function brainDeadline(s: GameState, r: BrainRound, ctx: Ctx): void {
  if (r.step === "question") return next(s, r, ctx);
  endRound(s, "hjarnslappet", brainScore(r, ctx.bank), ctx);
}

export function brainView(r: BrainRound, myTeam: string | null, bank: Bank): BrainView {
  const answered: Record<string, boolean> = {};
  for (const [id, a] of Object.entries(r.answers)) answered[id] = a[r.index] !== null;
  const q = byId(bank.brain, r.questions[r.index]);
  return {
    kind: "hjarnslappet",
    step: r.step,
    index: r.index,
    total: r.questions.length,
    current: r.step === "question" ? { question: q.question, options: q.options } : undefined,
    answered,
    myAnswer: myTeam ? r.answers[myTeam]?.[r.index] : undefined,
    summary:
      r.step === "reveal"
        ? r.questions.map((qid, i) => {
            const x = byId(bank.brain, qid);
            const answers: Record<string, number | null> = {};
            for (const [id, a] of Object.entries(r.answers)) answers[id] = a[i];
            return { question: x.question, options: x.options, correct: x.correct, answers };
          })
        : undefined,
  };
}
