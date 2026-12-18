import { byId, endRound, slotName, fail, ms, pick, player, SECONDS, teamIds, teamMembers, type Ctx } from "../game";
import type { Bank, FlockRound, FlockView, GameState } from "../types";

export const FLOCK_QUESTIONS = 4;

function round(s: GameState): FlockRound {
  if (s.phase !== "round" || s.round?.kind !== "flocken") fail("Det är ingen Flocken just nu.");
  return s.round;
}

/** Antal spelare i laget: det som angetts i lobbyn, men minst antalet telefoner i laget. */
export function teamSize(s: GameState, teamId: string): number {
  const t = s.teams.find((x) => x.id === teamId);
  return Math.max(t?.size ?? 1, teamMembers(s, teamId).length, 1);
}

/** Delar laget telefon? Då får samma telefon svara flera gånger (den skickas runt). */
function sharesPhone(s: GameState, teamId: string): boolean {
  return teamMembers(s, teamId).length < teamSize(s, teamId);
}

export function startFlock(s: GameState, ctx: Ctx): void {
  const questions: string[] = [];
  for (let i = 0; i < FLOCK_QUESTIONS; i++) questions.push(pick(ctx.bank.flock, s, ctx, questions).id);
  const answers: Record<string, number[]> = {};
  const points: Record<string, number> = {};
  for (const id of teamIds(s)) {
    answers[id] = [];
    points[id] = 0;
  }
  s.round = { kind: "flocken", questions, index: 0, step: "answer", answers, answeredBy: [], points };
  s.deadline = ctx.now + ms(SECONDS.flockAnswer);
}

export function flockAnswer(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "answer") fail("Det är inte dags att svara.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  const q = byId(ctx.bank.flock, r.questions[r.index]);
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail("Ogiltigt svar.");
  r.answers[teamId] ??= [];
  if (r.answers[teamId].length >= teamSize(s, teamId)) fail("Alla i ert lag har redan svarat.");
  if (!sharesPhone(s, teamId) && r.answeredBy.includes(playerId)) fail("Du har redan svarat.");
  r.answerNames ??= {};
  r.answerNames[teamId] ??= [];
  const who = sharesPhone(s, teamId) ? slotName(s, teamId, r.answers[teamId].length) : player(s, playerId).name;
  r.answerNames[teamId].push(who);
  r.answers[teamId].push(option);
  r.answeredBy.push(playerId);
  if (teamIds(s).every((id) => (r.answers[id]?.length ?? 0) >= teamSize(s, id))) result(s, r, ctx);
}

/** Flocken = det eller de alternativ som flest valt (minst två). Varje svar i flocken ger lagets 1 poäng. */
export function flockScore(r: FlockRound, optionCount: number) {
  const total = new Array(optionCount).fill(0);
  const counts: Record<string, number[]> = {};
  for (const [id, a] of Object.entries(r.answers)) {
    counts[id] = new Array(optionCount).fill(0);
    for (const o of a) {
      counts[id][o]++;
      total[o]++;
    }
  }
  const best = Math.max(...total);
  const flock = best >= 2 ? total.map((n, i) => (n === best ? i : -1)).filter((i) => i >= 0) : [];
  const gained: Record<string, number> = {};
  for (const [id, c] of Object.entries(counts)) gained[id] = flock.reduce((sum, o) => sum + c[o], 0);
  return { counts, flock, gained };
}

function result(s: GameState, r: FlockRound, ctx: Ctx): void {
  const q = byId(ctx.bank.flock, r.questions[r.index]);
  const { gained } = flockScore(r, q.options.length);
  for (const [id, n] of Object.entries(gained)) r.points[id] = (r.points[id] ?? 0) + n;
  r.step = "result";
  s.deadline = null;
}

export function flockDeadline(s: GameState, r: FlockRound, ctx: Ctx): void {
  if (r.step === "answer") return result(s, r, ctx);
  if (r.step === "result") {
    if (r.index + 1 >= r.questions.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    for (const id of Object.keys(r.answers)) r.answers[id] = [];
    r.answeredBy = [];
    r.answerNames = {};
    r.step = "answer";
    s.deadline = ctx.now + ms(SECONDS.flockAnswer);
    return;
  }
  endRound(s, "flocken", { ...r.points }, ctx);
}

export function flockView(s: GameState, r: FlockRound, playerId: string | null, bank: Bank): FlockView {
  const q = byId(bank.flock, r.questions[r.index]);
  const progress: FlockView["progress"] = {};
  for (const id of teamIds(s)) progress[id] = { given: r.answers[id]?.length ?? 0, needed: teamSize(s, id) };
  const me = playerId ? s.players.find((p) => p.id === playerId) : undefined;
  const myTeam = me?.teamId ?? null;
  const iAnswered = !!myTeam && (progress[myTeam].given >= progress[myTeam].needed || (!sharesPhone(s, myTeam) && r.answeredBy.includes(playerId!)));
  return {
    kind: "flocken",
    step: r.step,
    index: r.index,
    total: r.questions.length,
    question: q.question,
    options: q.options,
    progress,
    iAnswered,
    result: r.step !== "answer" ? { ...flockScore(r, q.options.length), voters: flockVoters(r) } : undefined,
    points: r.points,
  };
}

/** Vem som svarade vad, per lag (visas efter frågan). */
function flockVoters(r: FlockRound): Record<string, { option: number; name: string }[]> {
  const out: Record<string, { option: number; name: string }[]> = {};
  for (const [id, a] of Object.entries(r.answers)) out[id] = a.map((option, i) => ({ option, name: r.answerNames?.[id]?.[i] ?? "" }));
  return out;
}
