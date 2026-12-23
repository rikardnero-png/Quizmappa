import { byId, captainTeam, endRound, fail, ms, pick, SECONDS, teamIds, type Ctx } from "../game";
import { bestMatch, matches } from "../text";
import type { Bank, GameState, PingRound, PingView } from "../types";

/** Placeringspoäng: vinnaren 4, tvåan 2, trean 1. Två lag ger alltså 4–2. */
export const PING_PLACE_POINTS = [4, 2, 1, 0];

function round(s: GameState): PingRound {
  if (s.phase !== "round" || s.round?.kind !== "pingpong") fail("Det är ingen ping-pong just nu.");
  return s.round;
}

function chooser(s: GameState): string {
  return s.teams[s.chooserIndex % s.teams.length].id;
}

export function startPing(s: GameState, ctx: Ctx): void {
  const topic = pick(ctx.bank.topics, s, ctx);
  const r: PingRound = { kind: "pingpong", topicId: topic.id, turnTeamId: chooser(s), step: "answer", said: [], pending: null, out: [], clock: {} };
  s.round = r;
  startTurn(s, r, r.turnTeamId, ctx);
}

/** Lagets kvarvarande tid i millisekunder. */
function timeLeft(r: PingRound, teamId: string): number {
  return r.clock?.[teamId] ?? ms(SECONDS.pingClock);
}

/** Startar lagets klocka där den stannade förra gången. */
function startTurn(s: GameState, r: PingRound, teamId: string, ctx: Ctx): void {
  r.turnTeamId = teamId;
  r.step = "answer";
  s.deadline = ctx.now + timeLeft(r, teamId);
}

/** Stannar klockan när laget har svarat. */
function stopClock(s: GameState, r: PingRound, ctx: Ctx): void {
  r.clock = { ...r.clock, [r.turnTeamId]: Math.max(0, (s.deadline ?? ctx.now) - ctx.now) };
}

function inGame(s: GameState, r: PingRound): string[] {
  return teamIds(s).filter((id) => !r.out.some((o) => o.teamId === id));
}

function nextTeam(s: GameState, r: PingRound, after: string): string {
  const ids = teamIds(s);
  const i = ids.indexOf(after);
  for (let k = 1; k <= ids.length; k++) {
    const id = ids[(i + k) % ids.length];
    if (inGame(s, r).includes(id)) return id;
  }
  return after;
}

function knockOut(s: GameState, r: PingRound, teamId: string, reason: PingRound["out"][number]["reason"], ctx: Ctx): void {
  const next = nextTeam(s, r, teamId);
  r.out.push({ teamId, reason });
  r.pending = null;
  if (inGame(s, r).length <= 1) {
    r.step = "done";
    s.deadline = null;
    return;
  }
  startTurn(s, r, next, ctx);
}

function accept(s: GameState, r: PingRound, teamId: string, text: string, slot: number | null, ctx: Ctx): void {
  r.said.push({ teamId, text, slot });
  r.clock = { ...r.clock, [teamId]: timeLeft(r, teamId) + ms(SECONDS.pingBonus) };
  r.pending = null;
  startTurn(s, r, nextTeam(s, r, teamId), ctx);
}

export function pingAnswer(s: GameState, playerId: string, text: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "answer") fail("Det är inte dags att svara.");
  const teamId = captainTeam(s, playerId);
  if (teamId !== r.turnTeamId) fail("Det är inte ert lags tur.");
  const clean = text.trim().slice(0, 60);
  if (!clean) fail("Skriv ett svar först.");
  stopClock(s, r, ctx);
  const topic = byId(ctx.bank.topics, r.topicId);
  const slot = bestMatch(clean, topic.answers.map((a) => [a.text, ...(a.accept ?? [])]));

  const repeated =
    (slot !== null && r.said.some((x) => x.slot === slot)) ||
    r.said.some((x) => x.slot === null && matches(clean, [x.text]));
  if (repeated) return knockOut(s, r, teamId, "repeat", ctx);
  if (slot !== null) return accept(s, r, teamId, topic.answers[slot].text, slot, ctx);

  // Appen känner inte igen svaret: nästa lag får avgöra.
  r.pending = { teamId, text: clean, judgeTeamId: nextTeam(s, r, teamId) };
  r.step = "judge";
  s.deadline = ctx.now + ms(SECONDS.pingJudge);
}

export function pingJudge(s: GameState, playerId: string, ok: boolean, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "judge" || !r.pending) fail("Det finns inget att döma.");
  const teamId = captainTeam(s, playerId);
  if (teamId !== r.pending.judgeTeamId) fail("Det är ett annat lag som dömer.");
  const p = r.pending;
  if (ok) accept(s, r, p.teamId, p.text, null, ctx);
  else knockOut(s, r, p.teamId, "wrong", ctx);
}

/** Placering efter när lagen åkte ut: sist ute (eller kvar) vinner. */
export function pingResult(s: GameState, r: PingRound): { winner: string | undefined; points: Record<string, number> } {
  const left = inGame(s, r);
  const winner = left.length === 1 ? left[0] : undefined;
  const ranking = [...left, ...r.out.map((o) => o.teamId).reverse()];
  const points: Record<string, number> = {};
  ranking.forEach((id, i) => (points[id] = PING_PLACE_POINTS[i] ?? 0));
  return { winner, points };
}

export function pingDeadline(s: GameState, r: PingRound, ctx: Ctx): void {
  if (r.step === "answer") return knockOut(s, r, r.turnTeamId, "time", ctx);
  // Snälltolkning: svar som ingen hann döma räknas som godkända.
  if (r.step === "judge" && r.pending) return accept(s, r, r.pending.teamId, r.pending.text, null, ctx);
  endRound(s, "pingpong", pingResult(s, r).points, ctx);
}

export function pingView(s: GameState, r: PingRound, bank: Bank): PingView {
  const topic = byId(bank.topics, r.topicId);
  const res = r.step === "done" ? pingResult(s, r) : undefined;
  return {
    kind: "pingpong",
    step: r.step,
    topic: topic.topic,
    turnTeamId: r.turnTeamId,
    said: r.said.map(({ teamId, text }) => ({ teamId, text })),
    pending: r.pending,
    out: r.out,
    validCount: r.said.length,
    clock: Object.fromEntries(teamIds(s).map((id) => [id, Math.ceil(timeLeft(r, id) / 1000)])),
    winner: res?.winner,
    points: res?.points,
  };
}
