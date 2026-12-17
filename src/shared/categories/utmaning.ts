import { byId, captainTeam, endRound, fail, ms, pick, SECONDS, teamIds, type Ctx } from "../game";
import type { Bank, ChallengeRound, ChallengeView, GameState } from "../types";

export const CHALLENGES_PER_ROUND = 3;

function round(s: GameState): ChallengeRound {
  if (s.phase !== "round" || s.round?.kind !== "utmaning") fail("Det är ingen utmaning just nu.");
  return s.round;
}

export function startChallenge(s: GameState, ctx: Ctx): void {
  const challenges: string[] = [];
  // Minst en tidsutmaning per omgång, eftersom appen kan döma dem själv.
  const timers = ctx.bank.challenges.filter((c) => c.kind === "timer");
  challenges.push(pick(timers, s, ctx).id);
  for (let i = 1; i < CHALLENGES_PER_ROUND; i++) challenges.push(pick(ctx.bank.challenges, s, ctx, challenges).id);
  const points: Record<string, number> = {};
  for (const id of teamIds(s)) points[id] = 0;
  s.round = { kind: "utmaning", challenges, index: 0, step: "ready", times: {}, startedAt: null, votes: {}, winners: [], points };
  s.deadline = null;
}

/** Värden (eller vem som helst om värden är borta) startar när duellanterna är redo. */
export function challengeStart(s: GameState, isHostOrFree: boolean, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "ready") fail("Utmaningen är redan igång.");
  if (!isHostOrFree) fail("Värden startar utmaningen.");
  const c = byId(ctx.bank.challenges, r.challenges[r.index]);
  r.times = {};
  for (const id of teamIds(s)) r.times[id] = null;
  r.startedAt = ctx.now;
  r.mode = c.kind;
  r.step = "go";
  // Tidsutmaning: ingen synlig klocka alls (då går det inte att räkna). Värden kan avsluta om någon glömmer trycka.
  // Röstutmaning: klocka bara om utmaningen verkligen har en tidsgräns.
  s.deadline = c.kind === "vote" && c.seconds ? ctx.now + ms(c.seconds) : null;
}

/** Duellanten (lagets telefon) trycker Stopp i en tidsutmaning. */
export function challengeStop(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  const c = byId(ctx.bank.challenges, r.challenges[r.index]);
  if (r.step !== "go" || c.kind !== "timer") fail("Det finns inget att stoppa.");
  const teamId = captainTeam(s, playerId);
  if (r.times[teamId] !== null && r.times[teamId] !== undefined) fail("Ni har redan stoppat.");
  r.times[teamId] = ctx.now - r.startedAt!;
  if (teamIds(s).every((id) => r.times[id] !== null && r.times[id] !== undefined)) timerResult(s, r, ctx);
}

function timerResult(s: GameState, r: ChallengeRound, ctx: Ctx): void {
  const c = byId(ctx.bank.challenges, r.challenges[r.index]);
  const target = c.seconds! * 1000;
  let best = Infinity;
  for (const t of Object.values(r.times)) if (t !== null) best = Math.min(best, Math.abs(t - target));
  r.winners = Object.keys(r.times).filter((id) => r.times[id] !== null && Math.abs(r.times[id]! - target) === best);
  award(s, r);
}

/** Röstutmaning: varje lag röstar på ett annat lag. */
export function challengeVote(s: GameState, playerId: string, votedFor: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "vote") fail("Det är inte dags att rösta.");
  const teamId = captainTeam(s, playerId);
  if (votedFor === teamId) fail("Ni kan inte rösta på ert eget lag.");
  if (!teamIds(s).includes(votedFor)) fail("Okänt lag.");
  r.votes[teamId] = votedFor;
  if (teamIds(s).every((id) => r.votes[id])) voteResult(s, r);
  void ctx;
}

function voteResult(s: GameState, r: ChallengeRound): void {
  const count: Record<string, number> = {};
  for (const v of Object.values(r.votes)) count[v] = (count[v] ?? 0) + 1;
  const best = Math.max(0, ...Object.values(count));
  r.winners = best ? Object.keys(count).filter((id) => count[id] === best) : [];
  award(s, r);
}

function award(s: GameState, r: ChallengeRound): void {
  for (const id of r.winners) r.points[id] = (r.points[id] ?? 0) + 1;
  r.step = "result";
  s.deadline = null;
}

/** "Fortsätt" eller tiden ute. */
export function challengeDeadline(s: GameState, r: ChallengeRound, ctx: Ctx): void {
  const c = byId(ctx.bank.challenges, r.challenges[r.index]);
  switch (r.step) {
    case "ready":
      return challengeStart(s, true, ctx);
    case "go":
      if (c.kind === "timer") return timerResult(s, r, ctx);
      r.votes = {};
      r.step = "vote";
      s.deadline = ctx.now + ms(SECONDS.challengeVote);
      return;
    case "vote":
      return voteResult(s, r);
    case "result":
      if (r.index + 1 >= r.challenges.length) {
        r.step = "done";
        s.deadline = null;
        return;
      }
      r.index++;
      r.step = "ready";
      r.times = {};
      r.votes = {};
      r.winners = [];
      r.startedAt = null;
      s.deadline = null;
      return;
    case "done":
      return endRound(s, "utmaning", { ...r.points }, ctx);
  }
}

export function challengeView(r: ChallengeRound, bank: Bank): ChallengeView {
  const c = byId(bank.challenges, r.challenges[r.index]);
  const stopped: Record<string, boolean> = {};
  for (const [id, t] of Object.entries(r.times)) stopped[id] = t !== null;
  const shown = r.step === "result" || r.step === "done";
  const times: Record<string, number | null> = {};
  if (shown && c.kind === "timer") for (const [id, t] of Object.entries(r.times)) times[id] = t === null ? null : t / 1000;
  return {
    kind: "utmaning",
    step: r.step,
    index: r.index,
    total: r.challenges.length,
    challenge: { title: c.title, text: c.text, kind: c.kind, seconds: c.seconds },
    startedAt: r.startedAt,
    stopped,
    times: shown && c.kind === "timer" ? times : undefined,
    voted: Object.keys(r.votes),
    votes: shown ? r.votes : undefined,
    winners: r.winners,
    points: r.points,
  };
}
