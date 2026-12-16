import { byId, captainOf, endRound, fail, ms, player, SECONDS, teamIds, teamMembers, type Ctx } from "../game";
import { teamSize } from "./flocken";
import type { Bank, GameState, TrustRound, TrustView } from "../types";

function round(s: GameState): TrustRound {
  if (s.phase !== "round" || s.round?.kind !== "litar") fail("Det är ingen Litar ni på mig? just nu.");
  return s.round;
}

/**
 * Den som svarar är nästa person i laget efter kaptenen, så att kaptenen kan gissa.
 * Ett lag som delar en telefon skickar den till svararen och sedan tillbaka till laget.
 * Ett lag med bara en spelare svarar själv och får poäng för rätt svar.
 */
export function startTrust(s: GameState, ctx: Ctx): void {
  const teams: TrustRound["teams"] = {};
  const taken: string[] = [];
  for (const id of teamIds(s)) {
    const members = teamMembers(s, id);
    const captain = captainOf(s, id)!;
    const ci = members.findIndex((m) => m.id === captain);
    const shared = members.length < 2 && teamSize(s, id) > 1;
    const solo = members.length < 2 && !shared;
    const answerer = members.length < 2 ? captain : members[(ci + 1) % members.length].id;
    const pool = ctx.bank.trivia.filter((q) => !taken.includes(q.id));
    const fresh = pool.filter((q) => !s.used.includes(q.id));
    const choices = fresh.length ? fresh : pool;
    const q = choices[Math.floor(ctx.rand() * choices.length)];
    s.used.push(q.id);
    taken.push(q.id);
    teams[id] = { answererId: answerer, questionId: q.id, answer: null, guess: null, solo, ...(shared ? { shared } : {}) };
  }
  s.round = { kind: "litar", step: "answer", teams };
  s.deadline = ctx.now + ms(SECONDS.trustAnswer);
}

function teamDone(t: TrustRound["teams"][string]): boolean {
  return t.answer !== null && (t.solo || t.guess !== null);
}

export function trustAnswer(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "answer") fail("Det är inte dags att svara.");
  const me = player(s, playerId);
  const t = me.teamId ? r.teams[me.teamId] : undefined;
  if (!t || t.answererId !== playerId) fail("Det är inte du som svarar den här gången.");
  if (t.answer !== null) fail("Du har redan svarat.");
  const q = byId(ctx.bank.trivia, t.questionId);
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail("Ogiltigt svar.");
  t.answer = option;
  if (Object.values(r.teams).every(teamDone)) reveal(s, r);
}

export function trustGuess(s: GameState, playerId: string, guess: "right" | "wrong", ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "answer") fail("Det är inte dags att gissa.");
  const me = player(s, playerId);
  const t = me.teamId ? r.teams[me.teamId] : undefined;
  if (!t || t.solo) fail("Ert lag gissar inte den här gången.");
  if (t.shared) {
    if (t.answer === null) fail("Låt svararen svara först.");
  } else if (t.answererId === playerId) fail("Du som svarar får inte gissa.");
  if (captainOf(s, me.teamId!) !== playerId) fail("Bara kaptenen skickar in lagets gissning.");
  t.guess = guess;
  if (Object.values(r.teams).every(teamDone)) reveal(s, r);
  void ctx;
}

function reveal(s: GameState, r: TrustRound): void {
  r.step = "reveal";
  s.deadline = null;
}

export function trustPoints(t: TrustRound["teams"][string], correctOption: number): number {
  const right = t.answer === correctOption;
  if (t.solo) return right ? 2 : 0;
  if (t.guess === null) return 0;
  const guessedRight = (t.guess === "right") === right;
  return (guessedRight ? 2 : 0) + (right && t.guess === "right" ? 1 : 0);
}

export function trustDeadline(s: GameState, r: TrustRound, ctx: Ctx): void {
  if (r.step === "answer") return reveal(s, r);
  const deltas: Record<string, number> = {};
  for (const [id, t] of Object.entries(r.teams)) deltas[id] = trustPoints(t, byId(ctx.bank.trivia, t.questionId).correct);
  endRound(s, "litar", deltas, ctx);
}

export function trustView(r: TrustRound, myTeam: string | null, playerId: string | null, bank: Bank): TrustView {
  const reveal = r.step === "reveal";
  const teams: TrustView["teams"] = {};
  for (const [id, t] of Object.entries(r.teams)) {
    const q = byId(bank.trivia, t.questionId);
    const mine = id === myTeam;
    teams[id] = {
      answererId: t.answererId,
      solo: t.solo,
      shared: t.shared,
      question: mine || reveal ? q.question : undefined,
      options: mine || reveal ? q.options : undefined,
      answer: reveal || (playerId === t.answererId && !t.shared) ? t.answer : undefined,
      hasAnswered: t.answer !== null,
      guess: reveal || mine ? t.guess : undefined,
      hasGuessed: t.guess !== null,
      correct: reveal ? q.correct : undefined,
      points: reveal ? trustPoints(t, q.correct) : undefined,
    };
  }
  return { kind: "litar", step: r.step, teams };
}
