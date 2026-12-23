import { byId, captainOf, endRound, fail, ms, pick, player, SECONDS, teamIds, teamMembers, type Ctx } from "../game";
import { teamSize } from "./flocken";
import type { Bank, DuelRound, DuelView, GameState } from "../types";

/** Varje duell har fem frågor. Flest rätt vinner duellen. */
export const DUEL_QUESTIONS = 5;
/** Antal dueller när två ensamma spelare möts. Annars följer antalet det största laget. */
export const DUELS_ONE_ON_ONE = 3;
/** Poäng per vunnen duell. */
export const DUEL_POINTS = 2;

function round(s: GameState): DuelRound {
  if (s.phase !== "round" || s.round?.kind !== "duellen") fail("Det är ingen duell just nu.");
  return s.round;
}

/**
 * Spelare 1 mot spelare 1, sedan 2 mot 2 och så vidare. Antalet dueller följer det största laget,
 * så i ett mindre lag får någon spela flera gånger. Kaptenen börjar. Spelar man en mot en blir det
 * tre dueller, annars vore kategorin slut efter en.
 */
export function startDuel(s: GameState, ctx: Ctx): void {
  const ids = teamIds(s);
  const largest = Math.max(1, ...ids.map((id) => teamSize(s, id)));
  const duels = ids.length === 2 && largest === 1 ? DUELS_ONE_ON_ONE : largest;
  const lineup: Record<string, string[]> = {};
  const wins: Record<string, number> = {};
  for (const id of ids) {
    const members = teamMembers(s, id);
    const ci = Math.max(0, members.findIndex((m) => m.id === captainOf(s, id)));
    lineup[id] = Array.from({ length: duels }, (_, k) => members[(ci + k) % members.length].id);
    wins[id] = 0;
  }
  const questions: string[] = [];
  for (let i = 0; i < duels * DUEL_QUESTIONS; i++) questions.push(pick(ctx.bank.trivia, s, ctx, questions).id);
  s.round = {
    kind: "duellen",
    questions,
    index: 0,
    step: "ready",
    duel: 0,
    duels,
    lineup,
    duelists: {},
    hits: {},
    wins,
    asked: 0,
    duelWinner: undefined,
    locked: [],
    winner: null,
  };
  beginDuel(s.round);
  s.deadline = null;
}

function beginDuel(r: DuelRound): void {
  r.duelists = {};
  r.hits = {};
  for (const [id, line] of Object.entries(r.lineup)) {
    r.duelists[id] = line[r.duel];
    r.hits[id] = 0;
  }
  r.asked = 0;
  r.duelWinner = undefined;
  r.ready = [];
}

/** Duellanten har telefonen och är redo. När alla är redo börjar duellen (värden kan också starta den). */
export function duelReady(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "ready") fail("Duellen har redan börjat.");
  const teamId = player(s, playerId).teamId;
  if (!teamId || r.duelists[teamId] !== playerId) fail("Det är bara duellanterna som trycker Redo.");
  r.ready ??= [];
  if (!r.ready.includes(teamId)) r.ready.push(teamId);
  if (Object.keys(r.duelists).every((id) => r.ready!.includes(id))) startQuestion(s, r, ctx);
}

function startQuestion(s: GameState, r: DuelRound, ctx: Ctx): void {
  r.step = "question";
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
    r.hits[teamId]++;
    return result(s, r);
  }
  r.locked.push(teamId);
  if (Object.keys(r.duelists).every((id) => r.locked.includes(id))) result(s, r);
  void ctx;
}

function result(s: GameState, r: DuelRound): void {
  r.asked++;
  r.step = "result";
  s.deadline = null;
  // Duellen är slut när alla fem frågor är spelade.
  const best = Math.max(...Object.values(r.hits));
  if (r.asked >= DUEL_QUESTIONS) {
    const top = best > 0 ? Object.keys(r.hits).filter((id) => r.hits[id] === best) : [];
    // Bara en ensam ledare vinner duellen.
    r.duelWinner = top.length === 1 ? top : null;
    if (top.length === 1) r.wins[top[0]]++;
  }
}

export function duelDeadline(s: GameState, r: DuelRound, ctx: Ctx): void {
  if (r.step === "ready") return startQuestion(s, r, ctx);
  if (r.step === "question") return result(s, r);
  if (r.step === "result") {
    const duelOver = r.duelWinner !== undefined;
    if (duelOver && r.duel + 1 >= r.duels) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    r.locked = [];
    r.winner = null;
    if (duelOver) {
      // Paus innan nästa duell: nya spelare tar telefonerna.
      r.duel++;
      beginDuel(r);
      r.step = "ready";
      s.deadline = null;
      return;
    }
    return startQuestion(s, r, ctx);
  }
  const deltas: Record<string, number> = {};
  for (const [id, w] of Object.entries(r.wins)) if (w) deltas[id] = w * DUEL_POINTS;
  endRound(s, "duellen", deltas, ctx);
}

export function duelView(s: GameState, r: DuelRound, bank: Bank): DuelView {
  const q = byId(bank.trivia, r.questions[r.index]);
  const shared: DuelView["shared"] = {};
  for (const id of Object.keys(r.lineup)) {
    const size = teamSize(s, id);
    if (size > teamMembers(s, id).length) shared[id] = { player: (r.duel % size) + 1, of: size };
  }
  return {
    kind: "duellen",
    step: r.step,
    index: r.index,
    total: r.questions.length,
    question: r.step === "ready" ? "" : q.question,
    options: r.step === "ready" ? [] : q.options,
    correct: r.step === "question" || r.step === "ready" ? undefined : q.correct,
    duel: r.duel,
    duels: r.duels,
    duelists: r.duelists,
    hits: r.hits,
    wins: r.wins,
    duelWinner: r.duelWinner,
    shared,
    locked: r.locked,
    winner: r.winner,
    ready: r.ready ?? [],
  };
}
