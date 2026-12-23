import { byId, captainTeam, endRound, fail, ms, pick, SECONDS, teamIds, type Ctx } from "../game";
import type { Bank, GameState, TenRound, TenView } from "../types";

export const TEN_QUESTIONS = 3;

/** Placeringspoäng efter varje fråga, högst 12 på en omgång. Ett lag som kan ämnet drar då inte iväg i ställningen. */
export const TEN_PLACE_POINTS = [4, 2, 1, 0];

function round(s: GameState): TenRound {
  if (s.phase !== "round" || s.round?.kind !== "tiokampen") fail("Det är ingen Tiokampen just nu.");
  return s.round;
}

export function startTen(s: GameState, ctx: Ctx): void {
  const questions: string[] = [];
  for (let i = 0; i < TEN_QUESTIONS; i++) questions.push(pick(ctx.bank.ten, s, ctx, questions).id);
  const points: Record<string, number> = {};
  for (const id of teamIds(s)) points[id] = 0;
  s.round = { kind: "tiokampen", questions, index: 0, step: "turn", order: [], turn: null, taken: {}, status: {}, pots: {}, points };
  beginQuestion(s, s.round, ctx);
}

/** Ny fråga: alla lag med, tomma potter. Startlaget roterar mellan frågorna. */
function beginQuestion(s: GameState, r: TenRound, ctx: Ctx): void {
  const ids = teamIds(s);
  const shift = r.index % ids.length;
  r.order = [...ids.slice(shift), ...ids.slice(0, shift)];
  r.taken = {};
  r.last = undefined;
  r.gained = undefined;
  r.status = {};
  r.pots = {};
  for (const id of ids) {
    r.status[id] = "in";
    r.pots[id] = 0;
  }
  r.turn = r.order[0];
  r.step = "turn";
  s.deadline = ctx.now + ms(SECONDS.tenTurn);
}

/** Nästa lag i turordningen som fortfarande är med. Annars är frågan slut. */
function nextTurn(s: GameState, r: TenRound, ctx: Ctx): void {
  const left = Object.keys(r.taken).length < 10;
  const start = r.turn ? r.order.indexOf(r.turn) : -1;
  for (let k = 1; k <= r.order.length && left; k++) {
    const id = r.order[(start + k) % r.order.length];
    if (r.status[id] === "in") {
      r.turn = id;
      r.step = "turn";
      s.deadline = ctx.now + ms(SECONDS.tenTurn);
      return;
    }
  }
  finishQuestion(s, r);
}

/** Flest säkrade svar på frågan ger 4, tvåan 2 och trean 1. Lika många delar den högre placeringen. Inga säkrade ger 0. */
export function tenPlacement(secured: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(secured)) {
    const better = Object.values(secured).filter((x) => x > n).length;
    out[id] = n > 0 ? (TEN_PLACE_POINTS[better] ?? 0) : 0;
  }
  return out;
}

/** Lag som stannat eller fortfarande är med när frågan tar slut säkrar sin pott. Potterna ger placeringspoäng. */
function finishQuestion(s: GameState, r: TenRound): void {
  // Lag som svarat fel har redan tom pott.
  r.gained = tenPlacement(r.pots);
  for (const [id, n] of Object.entries(r.gained)) r.points[id] = (r.points[id] ?? 0) + n;
  r.turn = null;
  r.step = "result";
  s.deadline = null;
}

export function tenAnswer(s: GameState, playerId: string, item: number, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "turn") fail("Det är inte dags att svara.");
  const teamId = captainTeam(s, playerId);
  if (r.turn !== teamId) fail("Det är inte ert lags tur.");
  const q = byId(ctx.bank.ten, r.questions[r.index]);
  if (!Number.isInteger(item) || item < 0 || item >= q.items.length) fail("Ogiltigt alternativ.");
  if (r.taken[item]) fail("Det alternativet är redan taget.");
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail("Ogiltigt svar.");
  const correct = q.items[item].answer === option;
  r.taken[item] = { teamId, option, correct };
  r.last = item;
  if (correct) {
    r.pots[teamId] = (r.pots[teamId] ?? 0) + 1;
    nextTurn(s, r, ctx);
  } else {
    r.pots[teamId] = 0;
    r.status[teamId] = "out";
    nextTurn(s, r, ctx);
  }
}

/** På sin tur kan laget i stället för att svara stanna och säkra potten. */
export function tenStop(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "turn") fail("Det är inte dags just nu.");
  const teamId = captainTeam(s, playerId);
  if (r.turn !== teamId) fail("Det är inte ert lags tur.");
  r.status[teamId] = "stopped";
  nextTurn(s, r, ctx);
}

export function tenDeadline(s: GameState, r: TenRound, ctx: Ctx): void {
  switch (r.step) {
    case "turn":
      // Ingen tog beslut i tid: laget stannar och behåller potten.
      if (r.turn) r.status[r.turn] = "stopped";
      return nextTurn(s, r, ctx);
    case "result":
      if (r.index + 1 < r.questions.length) {
        r.index++;
        return beginQuestion(s, r, ctx);
      }
      r.step = "done";
      s.deadline = null;
      return;
    case "done":
      return endRound(s, "tiokampen", { ...r.points }, ctx);
  }
}

export function tenView(r: TenRound, bank: Bank): TenView {
  const q = byId(bank.ten, r.questions[r.index]);
  const reveal = r.step === "result" || r.step === "done";
  return {
    kind: "tiokampen",
    step: r.step,
    index: r.index,
    total: r.questions.length,
    question: q.question,
    options: q.options,
    items: q.items.map((it, i) => ({
      text: it.text,
      taken: r.taken[i],
      answer: reveal || r.taken[i] ? it.answer : undefined,
    })),
    last: r.last,
    order: r.order,
    turn: r.turn,
    status: r.status,
    pots: r.pots,
    points: r.points,
    gained: r.gained,
  };
}
