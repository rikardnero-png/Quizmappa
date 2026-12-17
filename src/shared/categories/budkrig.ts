import { endRound, fail, ms, pick, player, SECONDS, teamIds, teamMembers, byId, type Ctx } from "../game";
import type { Bank, BidRound, BidView, GameState } from "../types";

export const BID_TOPICS = 3;
/** Klarat bud ger budlaget 3 poäng. Misslyckas det får alla andra lag 2. */
export const BID_SUCCESS = 3;
export const BID_FAIL = 2;
export const BID_MAX = 50;

function round(s: GameState): BidRound {
  if (s.phase !== "round" || s.round?.kind !== "budkrig") fail("Det är inget Budkrig just nu.");
  return s.round;
}

/** Den i laget som ska svara på fråga nr index. Bjuder gör någon annan i laget (om det finns flera telefoner). */
function answererFor(s: GameState, teamId: string, index: number): string | null {
  const members = teamMembers(s, teamId);
  if (members.length < 2) return null;
  return members[index % members.length].id;
}

/** Får spelaren bjuda för sitt lag? Med flera telefoner i laget bjuder inte den som ska svara. */
export function canBid(s: GameState, r: BidRound, playerId: string): boolean {
  const teamId = s.players.find((p) => p.id === playerId)?.teamId;
  if (!teamId) return false;
  const answerer = r.answerer[teamId];
  return !answerer || answerer !== playerId;
}

export function startBid(s: GameState, ctx: Ctx): void {
  const topics: string[] = [];
  for (let i = 0; i < BID_TOPICS; i++) topics.push(pick(ctx.bank.bids, s, ctx, topics).id);
  const points: Record<string, number> = {};
  for (const id of teamIds(s)) points[id] = 0;
  s.round = {
    kind: "budkrig",
    topics,
    index: 0,
    step: "bid",
    order: [],
    turn: null,
    passed: [],
    high: null,
    answerer: {},
    judge: null,
    count: 0,
    success: null,
    points,
  };
  beginTopic(s, s.round, ctx);
}

function beginTopic(s: GameState, r: BidRound, ctx: Ctx): void {
  const ids = teamIds(s);
  const start = (s.chooserIndex + r.index) % ids.length;
  r.order = [...ids.slice(start), ...ids.slice(0, start)];
  r.turn = r.order[0];
  r.passed = [];
  r.high = null;
  r.answerer = {};
  for (const id of ids) r.answerer[id] = answererFor(s, id, r.index);
  r.judge = null;
  r.count = 0;
  r.success = null;
  r.step = "bid";
  s.deadline = ctx.now + ms(SECONDS.bidTurn);
}

function myTurnTeam(s: GameState, r: BidRound, playerId: string): string {
  if (r.step !== "bid") fail("Budgivningen är slut.");
  const teamId = player(s, playerId).teamId;
  if (!teamId || teamId !== r.turn) fail("Det är inte ert lag som bjuder nu.");
  if (!canBid(s, r, playerId)) fail("Du ska svara. Någon annan i laget bjuder.");
  return teamId;
}

export function bidRaise(s: GameState, playerId: string, bid: number, ctx: Ctx): void {
  const r = round(s);
  const teamId = myTurnTeam(s, r, playerId);
  if (!Number.isInteger(bid) || bid < 1 || bid > BID_MAX) fail(`Budet ska vara mellan 1 och ${BID_MAX}.`);
  if (r.high && bid <= r.high.bid) fail(`Ni måste bjuda mer än ${r.high.bid}.`);
  r.high = { teamId, bid };
  advance(s, r, ctx);
}

export function bidPass(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  const teamId = myTurnTeam(s, r, playerId);
  if (!r.high) fail("Första laget måste lägga ett bud.");
  if (r.high.teamId === teamId) fail("Ni har redan högsta budet.");
  r.passed.push(teamId);
  advance(s, r, ctx);
}

/** Nästa lag som inte passat. Är bara högsta budet kvar ska det leverera. */
function advance(s: GameState, r: BidRound, ctx: Ctx): void {
  const active = r.order.filter((id) => !r.passed.includes(id));
  if (active.length <= 1 && r.high) return deliver(s, r, ctx);
  const i = r.order.indexOf(r.turn!);
  for (let k = 1; k <= r.order.length; k++) {
    const next = r.order[(i + k) % r.order.length];
    if (!r.passed.includes(next)) {
      r.turn = next;
      break;
    }
  }
  if (r.high && r.turn === r.high.teamId) return deliver(s, r, ctx);
  s.deadline = ctx.now + ms(SECONDS.bidTurn);
}

function deliver(s: GameState, r: BidRound, ctx: Ctx): void {
  const bidder = r.high!.teamId;
  const i = r.order.indexOf(bidder);
  r.judge = r.order[(i + 1) % r.order.length];
  if (r.judge === bidder) r.judge = null;
  r.turn = null;
  r.step = "deliver";
  r.count = 0;
  s.deadline = ctx.now + ms(SECONDS.bidDeliver);
}

/** Laget som dömer räknar varje godkänt svar (eller ångrar ett). */
export function bidCount(s: GameState, playerId: string, delta: 1 | -1, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "deliver") fail("Det är inte dags att räkna.");
  const teamId = player(s, playerId).teamId;
  if (!teamId || (r.judge ? teamId !== r.judge : teamId === r.high!.teamId)) fail("Det är ett annat lag som räknar.");
  r.count = Math.max(0, r.count + (delta === 1 ? 1 : -1));
  if (r.count >= r.high!.bid) result(s, r, true);
}

function result(s: GameState, r: BidRound, success: boolean): void {
  r.success = success;
  const bidder = r.high!.teamId;
  if (success) r.points[bidder] = (r.points[bidder] ?? 0) + BID_SUCCESS;
  else for (const id of r.order) if (id !== bidder) r.points[id] = (r.points[id] ?? 0) + BID_FAIL;
  r.step = "result";
  s.deadline = null;
}

export function bidDeadline(s: GameState, r: BidRound, ctx: Ctx): void {
  if (r.step === "bid") {
    // Tiden ute: första budet blir 1, annars passar laget.
    if (!r.high) r.high = { teamId: r.turn!, bid: 1 };
    else r.passed.push(r.turn!);
    return advance(s, r, ctx);
  }
  if (r.step === "deliver") return result(s, r, r.count >= r.high!.bid);
  if (r.step === "result") {
    if (r.index + 1 >= r.topics.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    return beginTopic(s, r, ctx);
  }
  endRound(s, "budkrig", { ...r.points }, ctx);
}

export function bidView(r: BidRound, bank: Bank): BidView {
  return {
    kind: "budkrig",
    step: r.step,
    index: r.index,
    total: r.topics.length,
    topic: byId(bank.bids, r.topics[r.index]).topic,
    order: r.order,
    turn: r.turn,
    passed: r.passed,
    high: r.high,
    answerer: r.answerer,
    judge: r.judge,
    count: r.count,
    success: r.success,
    points: r.points,
  };
}
