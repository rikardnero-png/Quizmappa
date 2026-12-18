import { endRound, fail, ms, pick, player, SECONDS, teamIds, teamMembers, byId, type Ctx } from "../game";
import { teamSize } from "./flocken";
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
    step: "pick",
    order: [],
    bids: {},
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
  r.bids = {};
  r.tied = undefined;
  r.tieBid = undefined;
  r.firstAt = {};
  r.high = null;
  r.answerer = {};
  r.answererNum = {};
  r.picked = [];
  for (const id of ids) {
    r.answerer[id] = answererFor(s, id, r.index);
    // Ensam i laget: inget att välja.
    if (teamSize(s, id) < 2) r.picked.push(id);
    else if (teamMembers(s, id).length < 2) r.answererNum[id] = (r.index % teamSize(s, id)) + 1;
  }
  r.judge = null;
  r.count = 0;
  r.success = null;
  r.step = "pick";
  s.deadline = ctx.now + ms(SECONDS.bidPick);
  if (ids.every((id) => r.picked!.includes(id))) startBidding(s, r, ctx);
}

function startBidding(s: GameState, r: BidRound, ctx: Ctx): void {
  r.step = "bid";
  s.deadline = ctx.now + ms(SECONDS.bidTurn);
}

/** Laget väljer vem som ska svara innan ämnet visas. */
export function bidPick(s: GameState, playerId: string, a: { playerId?: string; num?: number }, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "pick") fail("Det är inte dags att välja vem som svarar.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  r.picked ??= [];
  if (r.picked.includes(teamId)) fail("Ert lag har redan valt.");
  const members = teamMembers(s, teamId);
  if (members.length >= 2) {
    if (!a.playerId || !members.some((m) => m.id === a.playerId)) fail("Välj någon i laget.");
    r.answerer[teamId] = a.playerId;
  } else {
    const n = Number(a.num);
    if (!Number.isInteger(n) || n < 1 || n > teamSize(s, teamId)) fail("Välj en spelare.");
    r.answererNum ??= {};
    r.answererNum[teamId] = n;
  }
  r.picked.push(teamId);
  if (teamIds(s).every((id) => r.picked!.includes(id))) startBidding(s, r, ctx);
}

/** Lagen som bjuder just nu: alla, eller bara de som hade lika högsta bud. */
function bidders(r: BidRound): string[] {
  return r.tied ?? r.order;
}

/** Alla lag bjuder samtidigt. Budet syns inte för de andra förrän alla bjudit. */
export function bidRaise(s: GameState, playerId: string, bid: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "bid") fail("Budgivningen är slut.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  if (!canBid(s, r, playerId)) fail("Du ska svara. Någon annan i laget bjuder.");
  if (!bidders(r).includes(teamId)) fail("Nu bjuder bara lagen som hade lika bud.");
  if (r.bids[teamId]) fail("Ert lag har redan bjudit.");
  if (!Number.isInteger(bid) || bid < 1 || bid > BID_MAX) fail(`Budet ska vara mellan 1 och ${BID_MAX}.`);
  if (r.tieBid && bid < r.tieBid) fail(`Ni kan inte gå under ${r.tieBid}.`);
  r.bids[teamId] = { bid, at: ctx.now };
  r.firstAt ??= {};
  r.firstAt[teamId] ??= ctx.now;
  if (bidders(r).every((id) => r.bids[id])) closeBidding(s, r, ctx);
}

/**
 * Högsta budet vinner. Lika högsta bud: de lagen bjuder igen (höja eller stå kvar).
 * Står alla kvar avgör vem som bjöd först. Bjöd ingen blir det 1 för första laget.
 */
function closeBidding(s: GameState, r: BidRound, ctx: Ctx): void {
  // Lag i omgjord budgivning som inte bjudit står kvar på sitt bud.
  if (r.tied) for (const id of r.tied) r.bids[id] ??= { bid: r.tieBid!, at: ctx.now };
  const given = r.order.filter((id) => r.bids[id]);
  if (!given.length) {
    r.bids[r.order[0]] = { bid: 1, at: ctx.now };
    given.push(r.order[0]);
  }
  const max = Math.max(...given.map((id) => r.bids[id].bid));
  const top = given.filter((id) => r.bids[id].bid === max);
  let winner: string | null = top.length === 1 ? top[0] : null;
  if (!winner && r.tied && max === r.tieBid) {
    // Ingen höjde: den som bjöd först vinner.
    winner = top.reduce((a, b) => ((r.firstAt?.[b] ?? 0) < (r.firstAt?.[a] ?? 0) ? b : a));
  }
  if (!winner) {
    r.tied = top;
    r.tieBid = max;
    for (const id of top) delete r.bids[id];
    s.deadline = ctx.now + ms(SECONDS.bidTurn);
    return;
  }
  r.high = { teamId: winner, bid: r.bids[winner].bid };
  deliver(s, r, ctx);
}

function deliver(s: GameState, r: BidRound, ctx: Ctx): void {
  const bidder = r.high!.teamId;
  const i = r.order.indexOf(bidder);
  r.judge = r.order[(i + 1) % r.order.length];
  if (r.judge === bidder) r.judge = null;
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
  // Tiden ute när lagen väljer: förvalet (turordning i laget) gäller.
  if (r.step === "pick") return startBidding(s, r, ctx);
  if (r.step === "bid") return closeBidding(s, r, ctx);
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

export function bidView(r: BidRound, myTeam: string | null, bank: Bank): BidView {
  const open = r.step !== "bid";
  const bids: Record<string, number> = {};
  for (const [id, b] of Object.entries(r.bids)) bids[id] = b.bid;
  return {
    kind: "budkrig",
    step: r.step,
    index: r.index,
    total: r.topics.length,
    topic: r.step === "pick" ? "" : byId(bank.bids, r.topics[r.index]).topic,
    order: r.order,
    bidded: Object.keys(r.bids).filter((id) => !r.tied || r.tied.includes(id)),
    tied: r.tied,
    tieBid: r.tieBid,
    bids: open ? bids : undefined,
    myBid: myTeam ? r.bids[myTeam]?.bid : undefined,
    high: r.high,
    answerer: r.answerer,
    answererNum: r.answererNum ?? {},
    picked: r.picked ?? [],
    judge: r.judge,
    count: r.count,
    success: r.success,
    points: r.points,
  };
}
