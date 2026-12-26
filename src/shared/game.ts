import { bestMatch, matches } from "./text";
import { percentAnswer, percentDeadline, percentLevel, percentView, startProcenten } from "./categories/procenten";
import { brainAnswer, brainDeadline, brainView, startBrain } from "./categories/hjarnslappet";
import { startTrust, trustAnswer, trustDeadline, trustGuess, trustView } from "./categories/litar";
import { duelAnswer, duelDeadline, duelReady, duelView, startDuel } from "./categories/duellen";
import { flockAnswer, flockDeadline, flockView, startFlock, teamSize } from "./categories/flocken";
import { startTen, tenAnswer, tenDeadline, tenStop, tenView } from "./categories/tiokampen";
import { musicBuzz, musicDeadline, musicJudge, musicView, parseCustomLyrics, startMusic } from "./categories/musik";
import { nearDeadline, nearFlagPins, nearPin, nearView, startNear } from "./categories/narmast";
import { scaleClueGiven, scaleCounter, scaleDeadline, scaleGuess, scaleView, startScale } from "./categories/skalan";
import { sportAnswer, sportDeadline, sportNext, sportView, startSport } from "./categories/sport";
import { greedDeadline, greedPick, greedView, startGreed } from "./categories/girig";
import { hurdleDeadline, hurdleOut, hurdleReady, hurdleView, startHurdle } from "./categories/hinderbana";
import { filmAnswer, filmDeadline, filmNext, filmView, startFilm } from "./categories/film";
import { pushDeadline, pushMoves, pushView, startPush } from "./categories/knuffrummen";
import { startTag, tagDeadline, tagReady, tagView } from "./categories/datten";
import { pingAnswer, pingDeadline, pingJudge, pingView, startPing } from "./categories/pingpong";
import {
  type BrainRound,
  CATEGORY_IDS,
  CATEGORY_INFO,
  OPTIONAL_CATEGORIES,
  type Action,
  type BoosterType,
  type Bank,
  type CategoryId,
  type GameState,
  type Player,
  type ResanRound,
  type RoundView,
  type Team,
  type CardView,
  type TimelineResult,
  type TimelineResultView,
  type TimelineRound,
  type Topp10Round,
  type View,
} from "./types";

// ---------- Inställningar ----------

export const MAX_TEAMS = 4;
export const MAX_PLAYERS_PER_TEAM = 4;
export const MAX_USES_PER_CATEGORY = 1;
export const ROUND_OPTIONS = [5, 8];
export const RESAN_POINTS = [10, 8, 6, 4, 2];
export const TIMELINE_EVENTS_PER_ROUND = 6;

/**
 * Svarstiden är högst 45 sekunder (kortare där reglerna säger det). Kategorivalet har en minut.
 * Resultatskärmar har ingen tid: man trycker Fortsätt när alla sett svaren.
 */
export const SECONDS = {
  choose: 60,
  resanClue: 30,
  resanJudging: 45,
  topp10Answer: 45,
  topp10Decide: 45,
  timelinePlace: 45,
  timelineDecide: 45,
  finalBet: 45,
  finalQuestion: 45,
  tiebreakQuestion: 45,
  percentLevel: 45,
  percentAnswer: 45,
  brainQuestion: 45,
  trustAnswer: 45,
  duelQuestion: 45,
  /** Ping-pong: lagets hela betänketid för omgången, som en schackklocka. Går bara på lagets egen tur. */
  pingClock: 60,
  /** Extra tid på lagets klocka för varje godkänt svar. */
  pingBonus: 10,
  pingJudge: 15,
  nearPlace: 45,
  musicListen: 45,
  musicAnswer: 10,
  musicJudge: 45,
  flockAnswer: 45,
  tenTurn: 45,
  sportAnswer: 45,
  sportLineup: 45,
  /** Gissa idrottaren: 30 sekunder per ledtråd, som Resan. */
  sportClue: 30,
  /** Skalan: ledtråden sägs högt och laget diskuterar. */
  scaleClue: 45,
  // Skalan: 1 minut för de som svarar (Rikards beslut, undantag från 45 s-taket).
  scaleGuess: 60,
  scaleCounter: 60,
  /** Girig: 30 sekunders prat och bluff före varje låsning. */
  greedTalk: 30,
  greedLock: 45,
  /** Hinderbanan: nedräkning, och längsta tid för en löpning (de flesta tar slut inom 45 s). */
  hurdleCountdown: 4,
  hurdleRun: 60,
  /** Så länge väntar servern på den sista löparens längd när alla andra åkt ut. */
  hurdleLast: 2,
  /** Gissa filmen: 20 sekunder per steg som ritas. */
  filmStep: 20,
  /** Knuffrummen: ett minispel med egen, längre tid. När första laget är ute får de andra 30 sekunder till. */
  pushCount: 3,
  pushPlay: 240,
  pushLast: 30,
  /** Datten: servern avslutar rundan själv (högst ungefär 3 min 15 s). Det här är bara ett skydd. */
  tagRun: 260,
};

const TEAM_PRESETS = [
  { name: "Röda laget", color: "#ff5a5f" },
  { name: "Blå laget", color: "#6fd3ff" },
  { name: "Gröna laget", color: "#2fd9a0" },
  { name: "Gula laget", color: "#ffd23f" },
];

export interface Ctx {
  now: number;
  rand: () => number;
  bank: Bank;
  /** Frågor som spelats i tidigare spel (id → när). Hamnar sist i slumpningen. */
  recent?: Record<string, number>;
}

export class GameError extends Error {}

export function fail(message: string): never {
  throw new GameError(message);
}

export const ms = (seconds: number) => seconds * 1000;

// ---------- Skapa spel ----------

function emptyUses(): Record<CategoryId, number> {
  return Object.fromEntries(CATEGORY_IDS.map((c) => [c, 0])) as Record<CategoryId, number>;
}

export function createGame(code: string, now: number): GameState {
  return {
    code,
    hostId: null,
    players: [],
    teams: TEAM_PRESETS.slice(0, 2).map((t, i) => ({ id: `t${i + 1}`, ...t, score: 0 })),
    settings: { rounds: 5 },
    phase: "lobby",
    roundNo: 0,
    chooserIndex: 0,
    categoryUses: emptyUses(),
    used: [],
    deadline: null,
    round: null,
    lastRoundResult: null,
    final: null,
    tiebreak: null,
    winners: null,
    nextOrder: 1,
    updatedAt: now,
  };
}

// ---------- Hjälpfunktioner ----------

export function teamMembers(s: GameState, teamId: string): Player[] {
  return s.players.filter((p) => p.teamId === teamId).sort((a, b) => a.order - b.order);
}

/** Kaptenen roterar varje omgång. Är kaptenen frånkopplad tar nästa i laget över. */
export function captainOf(s: GameState, teamId: string): string | null {
  const members = teamMembers(s, teamId);
  if (!members.length) return null;
  const start = (Math.max(s.roundNo, 1) - 1) % members.length;
  for (let i = 0; i < members.length; i++) {
    const p = members[(start + i) % members.length];
    if (p.connected) return p.id;
  }
  return members[start].id;
}

export function team(s: GameState, teamId: string): Team {
  return s.teams.find((t) => t.id === teamId) ?? fail("Laget finns inte.");
}

export function player(s: GameState, playerId: string): Player {
  return s.players.find((p) => p.id === playerId) ?? fail("Gå med i spelet först.");
}

/** Spelarens lag, och kontroll att spelaren är kapten. */
export function captainTeam(s: GameState, playerId: string): string {
  const p = player(s, playerId);
  if (!p.teamId) fail("Du är inte med i något lag.");
  if (captainOf(s, p.teamId) !== playerId) fail("Bara lagets kapten kan svara.");
  return p.teamId;
}

export function pick<T extends { id: string }>(items: T[], s: GameState, ctx: Ctx, exclude: string[] = []): T {
  const avoid = new Set([...s.used, ...exclude]);
  let pool = items.filter((i) => !avoid.has(i.id));
  if (!pool.length) pool = items.filter((i) => !exclude.includes(i.id));
  if (!pool.length) fail("Frågebanken är tom.");
  // Frågor som inte spelats nyligen (i något spel) först. Är alla nyligen spelade tas den som spelades längst sedan.
  const recent = ctx.recent ?? {};
  const fresh = pool.filter((i) => !(i.id in recent));
  const item = fresh.length
    ? fresh[Math.floor(ctx.rand() * fresh.length)]
    : pool.reduce((a, b) => (recent[b.id] < recent[a.id] ? b : a));
  s.used.push(item.id);
  return item;
}

export function byId<T extends { id: string }>(items: T[], id: string): T {
  return items.find((i) => i.id === id) ?? fail(`Hittar inte fråga ${id}.`);
}

/** Namnet på spelare nr i (0-baserat) i laget: inskrivet namn, telefonens namn eller "Spelare N". */
export function slotName(s: GameState, teamId: string, i: number): string {
  const t = s.teams.find((x) => x.id === teamId);
  return t?.names?.[i]?.trim() || teamMembers(s, teamId)[i]?.name || `Spelare ${i + 1}`;
}

export function teamIds(s: GameState): string[] {
  return s.teams.map((t) => t.id);
}

function chooserTeamId(s: GameState): string | null {
  if (!s.teams.length) return null;
  return s.teams[s.chooserIndex % s.teams.length].id;
}

/** Har värden stängt av minispelet i lobbyn? */
function isOff(s: GameState, c: CategoryId): boolean {
  return s.settings.off?.includes(c) ?? false;
}

function availableCategories(s: GameState): CategoryId[] {
  return CATEGORY_IDS.filter((c) => !isOff(s, c) && (s.categoryUses[c] ?? 0) < MAX_USES_PER_CATEGORY && !blockedReason(s, c));
}

/** Kategorier som inte går att spela med just det här sällskapet. */
/** Kategorier som inte finns i barnläget (för svåra eller utan barnfrågor). */
export const KIDS_BLOCKED: CategoryId[] = ["resan", "topp10", "musik", "sport"];

export function blockedReason(s: GameState, c: CategoryId): string | null {
  if (s.settings.kids && KIDS_BLOCKED.includes(c)) return "Den här kategorin finns inte i barnläget.";
  if (c === "flocken") {
    const players = teamIds(s).reduce((sum, id) => sum + teamSize(s, id), 0);
    if (players <= 2) return "Flocken behöver minst tre spelare, annars kan ingen flock bildas.";
  }
  if (c === "girig" && teamIds(s).length <= 2) return "Girig behöver minst tre lag, annars blir det för lätt att undvika varandra.";
  if (c === "litar") {
    const players = teamIds(s).reduce((sum, id) => sum + teamSize(s, id), 0);
    if (players <= 2) return "Litar ni på mig? behöver minst tre spelare.";
  }
  if (c === "skalan" && teamIds(s).some((id) => teamSize(s, id) < 2)) {
    return "Skalan kräver minst två spelare i varje lag: en ger ledtråden och resten gissar.";
  }
  return null;
}

/**
 * Ett sparat spel kan ha en kategori som har tagits bort ur appen sedan dess.
 * Pågick den får laget välja en ny, och den försvinner ur sammanställningen.
 */
export function dropRemovedCategories(s: GameState, now: number): GameState {
  const known = (c: string) => (CATEGORY_IDS as string[]).includes(c);
  const current = s.round?.kind ?? s.introCategory;
  if (current && !known(current)) {
    s.introCategory = null;
    beginChoose(s, now);
  }
  if (s.log) s.log = s.log.filter((l) => l.category === "final" || known(l.category));
  return s;
}

// ---------- Åtgärder från spelarna ----------

export function applyAction(state: GameState, playerId: string, action: Action, ctx: Ctx): GameState {
  const s = structuredClone(state);
  handle(s, playerId, action, ctx);
  s.updatedAt = ctx.now;
  return tick(s, ctx);
}

function handle(s: GameState, playerId: string, a: Action, ctx: Ctx): void {
  if (a.type === "join") return join(s, playerId, a.name, ctx);

  const me = player(s, playerId);
  const isHost = s.hostId === playerId;

  switch (a.type) {
    case "leaveGame": {
      if (me.teamId && s.phase !== "lobby") fail("Du är med i ett lag.");
      s.players = s.players.filter((p) => p.id !== playerId);
      if (s.hostId === playerId) s.hostId = s.players[0]?.id ?? null;
      return;
    }
    case "setKids": {
      if (!isHost) fail("Bara värden kan ändra det.");
      if (s.phase !== "lobby") fail("Spelet har redan startat.");
      s.settings.kids = !!a.kids;
      return;
    }
    case "setCategoryOn": {
      if (!isHost) fail("Bara värden kan ändra det.");
      if (s.phase !== "lobby") fail("Spelet har redan startat.");
      if (!OPTIONAL_CATEGORIES.includes(a.category)) fail("Den kategorin går inte att stänga av.");
      const off = (s.settings.off ?? []).filter((c) => c !== a.category);
      s.settings.off = a.on ? off : [...off, a.category];
      return;
    }
    case "voteCategory": {
      if (s.phase !== "finished") fail("Man röstar när spelet är slut.");
      if (!(s.log ?? []).some((l) => l.category === a.category)) fail("Den kategorin spelades inte.");
      const mine = ((s.votes ??= {})[playerId] ??= {});
      if (a.vote === 1 || a.vote === -1) mine[a.category] = a.vote;
      else delete mine[a.category];
      return;
    }
    case "setTeam": {
      if (s.phase !== "lobby" && me.teamId) fail("Du kan bara byta lag innan spelet startar.");
      team(s, a.teamId);
      if (teamMembers(s, a.teamId).length >= MAX_PLAYERS_PER_TEAM) fail("Laget är fullt.");
      me.teamId = a.teamId;
      return;
    }
    case "addTeam": {
      if (s.phase !== "lobby") fail("Spelet har redan startat.");
      if (s.teams.length >= MAX_TEAMS) fail(`Högst ${MAX_TEAMS} lag.`);
      const preset = TEAM_PRESETS.find((p) => !s.teams.some((t) => t.color === p.color))!;
      const id = `t${Math.max(0, ...s.teams.map((t) => Number(t.id.slice(1)))) + 1}`;
      s.teams.push({ id, ...preset, score: 0 });
      return;
    }
    case "renameTeam": {
      if (s.phase !== "lobby") fail("Lagnamn kan bara ändras innan spelet startar.");
      if (me.teamId !== a.teamId && !isHost) fail("Du kan bara byta namn på ditt eget lag.");
      const name = a.name.trim().slice(0, 24);
      if (!name) fail("Skriv ett namn.");
      team(s, a.teamId).name = name;
      return;
    }
    case "setRounds": {
      if (!isHost) fail("Bara värden kan ändra det.");
      if (s.phase !== "lobby") fail("Spelet har redan startat.");
      if (!ROUND_OPTIONS.includes(a.rounds)) fail("Ogiltigt antal omgångar.");
      s.settings.rounds = a.rounds;
      return;
    }
    case "start":
      return start(s, isHost, ctx);
    case "playMini":
      return playMini(s, isHost, a.category, ctx);
    case "chooseCategory":
      return chooseCategory(s, playerId, a.category, ctx);
    case "resanAnswer":
      return resanAnswer(s, playerId, a.text, ctx);
    case "resanNext":
      return resanNext(s, playerId, ctx);
    case "topp10Answer":
      return topp10Answer(s, playerId, a.text, ctx);
    case "topp10Decide":
      return topp10Decide(s, playerId, a.cont, ctx);
    case "timelinePlace":
      return timelinePlace(s, playerId, a.position, ctx);
    case "timelineDecide":
      return timelineDecide(s, playerId, a.cont, ctx);
    case "judge":
      return judge(s, playerId, a.teamId, a.ok, ctx);
    case "percentLevel":
      return percentLevel(s, playerId, a.level, ctx);
    case "percentAnswer":
      return percentAnswer(s, playerId, a.text, ctx);
    case "brainAnswer":
      return brainAnswer(s, playerId, a.option, ctx);
    case "trustAnswer":
      return trustAnswer(s, playerId, a.option, ctx);
    case "trustGuess":
      return trustGuess(s, playerId, a.guess, ctx);
    case "duelAnswer":
      return duelAnswer(s, playerId, a.option, ctx);
    case "duelReady":
      return duelReady(s, playerId, ctx);
    case "mapFlagPins":
      return nearFlagPins(s, playerId, a.pins, ctx);
    case "mapPin":
      return nearPin(s, playerId, a.lat, a.lon, ctx);
    case "setTeamSize": {
      if (s.phase !== "lobby") fail("Antal spelare kan bara ändras innan spelet startar.");
      if (me.teamId !== a.teamId && !isHost) fail("Du kan bara ändra ditt eget lag.");
      if (!Number.isInteger(a.size) || a.size < 1 || a.size > MAX_PLAYERS_PER_TEAM) fail(`Högst ${MAX_PLAYERS_PER_TEAM} spelare per lag.`);
      team(s, a.teamId).size = a.size;
      return;
    }
    case "setPlayerNames": {
      if (s.phase !== "lobby") fail("Namnen kan bara ändras innan spelet startar.");
      if (me.teamId !== a.teamId && !isHost) fail("Du kan bara ändra ditt eget lag.");
      if (!Array.isArray(a.names)) fail("Ogiltiga namn.");
      team(s, a.teamId).names = a.names.slice(0, MAX_PLAYERS_PER_TEAM).map((n) => String(n ?? "").trim().slice(0, 20));
      return;
    }
    case "flockAnswer":
      return flockAnswer(s, playerId, a.option, ctx);
    case "greedPick":
      return greedPick(s, playerId, a.option, ctx);
    case "hurdleReady":
      return hurdleReady(s, playerId, ctx);
    case "hurdleOut":
      return hurdleOut(s, playerId, a.metres, !!a.last, ctx);
    case "hurdleJump":
      return; // Servern skickar bara vidare hoppen, de ändrar inget i spelet.
    case "tenAnswer":
      return tenAnswer(s, playerId, a.item, a.option, ctx);
    case "tenStop":
      return tenStop(s, playerId, ctx);
    case "scaleClueGiven":
      return scaleClueGiven(s, playerId, ctx);
    case "scaleGuess":
      return scaleGuess(s, playerId, a.value, ctx);
    case "scaleCounter":
      return scaleCounter(s, playerId, a.dir, ctx);
    case "useBooster":
      return useBooster(s, playerId, a.booster, a.target);
    case "tagReady":
      return tagReady(s, playerId, ctx);
    case "tagInput":
      return; // Går direkt till rummet på servern och ändrar inget i spelets tillstånd.
    case "filmAnswer":
      return filmAnswer(s, playerId, a.text, ctx);
    case "filmNext":
      return filmNext(s, playerId, ctx);
    case "pushMoves":
      return pushMoves(s, playerId, a.room, a.moves, ctx);
    case "sportNext":
      return sportNext(s, playerId, ctx);
    case "sportAnswer":
      return sportAnswer(s, playerId, a, ctx);
    case "musicBuzz":
      return musicBuzz(s, playerId, ctx);
    case "musicJudge":
      return musicJudge(s, playerId, a.ok, ctx);
    case "setCustomLyrics":
      if (!isHost) fail("Bara värden kan lägga in egna textrader.");
      s.customLyrics = parseCustomLyrics(String(a.text ?? ""));
      return;
    case "pingAnswer":
      return pingAnswer(s, playerId, a.text, ctx);
    case "pingJudge":
      return pingJudge(s, playerId, a.ok, ctx);
    case "finalBet":
      return finalBet(s, playerId, a.amount, ctx);
    case "finalAnswer":
      return finalAnswer(s, playerId, a.option, ctx);
    case "tiebreakAnswer":
      return tiebreakAnswer(s, playerId, a.value, ctx);
    case "skip": {
      const host = s.players.find((p) => p.id === s.hostId);
      if (!isHost && host?.connected) fail("Det är värden som trycker Fortsätt.");
      if (!isSkippable(s)) fail("Det går inte att fortsätta just nu.");
      return onDeadline(s, ctx);
    }
    case "abortGame":
    case "newGame": {
      if (!isHost) fail(a.type === "abortGame" ? "Bara värden kan avbryta quizet." : "Bara värden kan starta ett nytt spel.");
      if (a.type === "newGame" && s.phase !== "finished") fail("Spelet är inte slut än.");
      if (s.phase === "lobby") fail("Quizet har inte startat.");
      return backToLobby(s);
    }
  }
}

function backToLobby(s: GameState): void {
  for (const t of s.teams) t.score = 0;
  Object.assign(s, {
    phase: "lobby",
    mini: false,
    roundNo: 0,
    chooserIndex: 0,
    categoryUses: emptyUses(),
    deadline: null,
    introCategory: null,
    round: null,
    lastRoundResult: null,
    boosters: { used: {}, pending: [] },
    final: null,
    tiebreak: null,
    winners: null,
    log: [],
    fastest: null,
    votes: {},
  } satisfies Partial<GameState>);
}

function join(s: GameState, playerId: string, rawName: string, ctx: Ctx): void {
  const name = rawName.trim().slice(0, 20);
  if (!name) fail("Skriv ditt namn.");
  const existing = s.players.find((p) => p.id === playerId);
  if (existing) {
    existing.name = name;
    existing.connected = true;
    return;
  }
  if (s.players.length >= MAX_TEAMS * MAX_PLAYERS_PER_TEAM) fail("Spelet är fullt.");
  const p: Player = { id: playerId, name, teamId: null, order: s.nextOrder++, connected: true };
  // Lägg nya spelare i det minsta laget som har plats, så att det går fort att komma igång.
  const open = s.teams
    .filter((t) => teamMembers(s, t.id).length < MAX_PLAYERS_PER_TEAM)
    .sort((a, b) => teamMembers(s, a.id).length - teamMembers(s, b.id).length);
  if (s.phase === "lobby" && open.length) p.teamId = open[0].id;
  s.players.push(p);
  if (!s.hostId) s.hostId = playerId;
  void ctx;
}

function start(s: GameState, isHost: boolean, ctx: Ctx): void {
  if (!isHost) fail("Bara värden kan starta spelet.");
  if (s.phase !== "lobby") fail("Spelet har redan startat.");
  lockTeams(s);
  s.mini = false;
  s.roundNo = 1;
  s.startedAt = ctx.now;
  s.log = [];
  s.fastest = null;
  s.votes = {};
  s.chooserIndex = Math.floor(ctx.rand() * s.teams.length);
  beginChoose(s, ctx.now);
}

/** Lagen som är med när spelet startar: tomma lag tas bort och spelare utan lag får ett. */
function lockTeams(s: GameState): void {
  s.boosters = { used: {}, pending: [] };
  const filled = filledTeams(s);
  if (filled.length < 2) fail("Det behövs minst två lag med spelare.");
  for (const p of s.players) if (!p.teamId) p.teamId = filled[0].id;
  s.teams = filled;
}

function filledTeams(s: GameState): Team[] {
  return s.teams.filter((t) => teamMembers(s, t.id).length > 0);
}

/**
 * Minispel: en kategori spelas för sig med regler, omgång och resultat. Poängen börjar om varje gång.
 * Spelar man flera i rad fortsätter omgångsnumret, så att kaptenen och laget som börjar roterar.
 */
function playMini(s: GameState, isHost: boolean, category: CategoryId, ctx: Ctx): void {
  if (!isHost) fail("Bara värden kan starta ett minispel.");
  const again = !!s.mini && s.phase === "standings";
  if (s.phase !== "lobby" && !again) fail("Spelet har redan startat.");
  if (!CATEGORY_IDS.includes(category)) fail("Okänd kategori.");
  lockTeams(s);
  const blocked = blockedReason(s, category);
  if (blocked) fail(blocked);
  for (const t of s.teams) t.score = 0;
  s.mini = true;
  s.startedAt = ctx.now;
  s.lastRoundResult = null;
  s.log = [];
  s.fastest = null;
  s.votes = {};
  s.categoryUses = emptyUses();
  s.roundNo = again ? s.roundNo + 1 : 1;
  s.chooserIndex = again ? s.chooserIndex + 1 : Math.floor(ctx.rand() * s.teams.length);
  beginIntro(s, category);
}

function beginChoose(s: GameState, now: number): void {
  s.phase = "choose";
  s.round = null;
  s.deadline = now + ms(SECONDS.choose);
}

function chooseCategory(s: GameState, playerId: string, category: CategoryId, ctx: Ctx): void {
  if (s.phase !== "choose") fail("Det är inte dags att välja kategori.");
  const teamId = captainTeam(s, playerId);
  if (teamId !== chooserTeamId(s)) fail("Det är inte ert lag som väljer.");
  if (!availableCategories(s).includes(category)) fail("Den kategorin är redan förbrukad.");
  beginIntro(s, category);
}

/** Reglerna visas utan tidsgräns. Omgången, och klockan, börjar när värden trycker Starta. */
function beginIntro(s: GameState, category: CategoryId): void {
  s.phase = "intro";
  s.introCategory = category;
  s.deadline = null;
}

function startRound(s: GameState, category: CategoryId, ctx: Ctx): void {
  s.categoryUses[category] = (s.categoryUses[category] ?? 0) + 1;
  s.phase = "round";
  s.introCategory = null;
  if (category === "procenten") return startProcenten(s, ctx);
  if (category === "hjarnslappet") return startBrain(s, ctx);
  if (category === "litar") return startTrust(s, ctx);
  if (category === "duellen") return startDuel(s, ctx);
  if (category === "pingpong") return startPing(s, ctx);
  if (category === "narmast") return startNear(s, ctx);
  if (category === "musik") return startMusic(s, ctx);
  if (category === "flocken") return startFlock(s, ctx);
  if (category === "tiokampen") return startTen(s, ctx);
  if (category === "sport") return startSport(s, ctx);
  if (category === "skalan") return startScale(s, ctx);
  if (category === "girig") return startGreed(s, ctx);
  if (category === "hinderbana") return startHurdle(s);
  if (category === "film") return startFilm(s, ctx);
  if (category === "knuffrummen") return startPush(s, ctx);
  if (category === "datten") return startTag(s, ctx);
  if (category === "resan") {
    const trip = pick(ctx.bank.trips, s, ctx);
    s.round = { kind: "resan", tripId: trip.id, clueIndex: 0, step: "clues", answers: {} };
    s.deadline = ctx.now + ms(SECONDS.resanClue);
  } else if (category === "topp10") {
    const list = pick(ctx.bank.lists, s, ctx);
    const teams: Topp10Round["teams"] = {};
    for (const id of teamIds(s)) teams[id] = { pot: 0, status: "active" };
    s.round = {
      kind: "topp10",
      listId: list.id,
      turnTeamId: chooserTeamId(s)!,
      teams,
      found: list.answers.map(() => null),
      step: "answer",
      feed: [],
    };
    s.deadline = ctx.now + ms(SECONDS.topp10Answer);
  } else {
    const startEvent = pick(ctx.bank.events, s, ctx);
    const events: string[] = [];
    for (let i = 0; i < TIMELINE_EVENTS_PER_ROUND; i++) {
      const candidates = ctx.bank.events.filter(
        (e) => e.year !== startEvent.year && !events.includes(e.id) && e.id !== startEvent.id,
      );
      events.push(pick(candidates, s, ctx, [startEvent.id, ...events]).id);
    }
    const teams: TimelineRound["teams"] = {};
    for (const id of teamIds(s)) {
      teams[id] = { timeline: [startEvent.id], roundCards: [], status: "active", placement: null, result: null, decided: false };
    }
    s.round = { kind: "tidslinjen", startId: startEvent.id, events, index: 0, step: "place", teams };
    s.deadline = ctx.now + ms(SECONDS.timelinePlace);
  }
}

/** Sparar det snabbaste rätta svaret i Hjärnsläppet till slutskärmen. */
function noteFastest(s: GameState, r: BrainRound, bank: Bank): void {
  r.questions.forEach((qid, i) => {
    const q = byId(bank.brain, qid);
    for (const [teamId, times] of Object.entries(r.times ?? {})) {
      const ms = times[i];
      if (ms == null || r.answers[teamId]?.[i] !== q.correct) continue;
      if (!s.fastest || ms < s.fastest.ms) s.fastest = { teamId, ms };
    }
  });
}

export function endRound(s: GameState, category: CategoryId, raw: Record<string, number>, ctx: Ctx): void {
  if (s.round?.kind === "hjarnslappet") noteFastest(s, s.round, ctx.bank);
  const { deltas, notes } = applyBoosters(s, raw);
  for (const t of s.teams) t.score += deltas[t.id] ?? 0;
  s.lastRoundResult = { category, deltas, notes };
  (s.log ??= []).push({ category, deltas });
  s.round = null;
  s.phase = "standings";
  s.deadline = null;
}

// ---------- Boosters ----------

export const BOOSTERS: Record<BoosterType, { name: string; icon: string; text: string; target: boolean }> = {
  joker: { name: "Joker", icon: "🃏", text: "Era poäng i nästa kategori dubblas.", target: false },
  sabotage: { name: "Sabotage", icon: "💣", text: "Ett lag ni väljer får bara hälften av sina poäng i nästa kategori.", target: true },
  stold: { name: "Stöldrundan", icon: "🦹", text: "Ni snor hälften av poängen ett lag ni väljer tar i nästa kategori.", target: true },
};

/** Boosters kan aktiveras mellan omgångarna och medan kategorin väljs, inte inför finalen. */
export function boostersOpen(s: GameState): boolean {
  if (s.mini) return false;
  if (s.phase === "choose") return true;
  return s.phase === "standings" && s.roundNo < s.settings.rounds;
}

function useBooster(s: GameState, playerId: string, type: BoosterType, target: string | undefined): void {
  const teamId = captainTeam(s, playerId);
  if (!(type in BOOSTERS)) fail("Okänd booster.");
  if (!boostersOpen(s)) fail("Boosters används mellan omgångarna, innan kategorin väljs.");
  s.boosters ??= { used: {}, pending: [] };
  const b = s.boosters;
  if (b.used[teamId]?.includes(type)) fail("Den boostern har ni redan använt.");
  if (b.pending.some((p) => p.teamId === teamId)) fail("Ni har redan en booster till nästa kategori.");
  if (BOOSTERS[type].target) {
    if (!target || target === teamId) fail("Välj ett annat lag.");
    team(s, target);
  }
  (b.used[teamId] ??= []).push(type);
  b.pending.push({ teamId, type, target: BOOSTERS[type].target ? target : undefined });
}

/** Joker först, sedan sabotage och sist stölder. Bara plus halveras eller stjäls. */
function applyBoosters(s: GameState, raw: Record<string, number>) {
  const deltas = { ...raw };
  const notes: string[] = [];
  const pending = s.boosters?.pending ?? [];
  const name = (id: string) => s.teams.find((t) => t.id === id)?.name ?? "";
  for (const p of pending.filter((x) => x.type === "joker")) {
    const before = deltas[p.teamId] ?? 0;
    deltas[p.teamId] = before * 2;
    notes.push(`🃏 ${name(p.teamId)} spelade Joker: ${signed(before)} blev ${signed(before * 2)}.`);
  }
  for (const p of pending.filter((x) => x.type === "sabotage")) {
    const before = deltas[p.target!] ?? 0;
    if (before > 0) deltas[p.target!] = Math.floor(before / 2);
    notes.push(
      before > 0
        ? `💣 ${name(p.teamId)} saboterade ${name(p.target!)}: ${signed(before)} blev ${signed(deltas[p.target!])}.`
        : `💣 ${name(p.teamId)} saboterade ${name(p.target!)}, men det fanns inga poäng att halvera.`,
    );
  }
  for (const p of pending.filter((x) => x.type === "stold")) {
    const before = deltas[p.target!] ?? 0;
    const steal = before > 0 ? Math.ceil(before / 2) : 0;
    deltas[p.target!] = before - steal;
    deltas[p.teamId] = (deltas[p.teamId] ?? 0) + steal;
    notes.push(
      steal
        ? `🦹 ${name(p.teamId)} snodde ${steal} poäng från ${name(p.target!)}.`
        : `🦹 ${name(p.teamId)} försökte stjäla från ${name(p.target!)}, men det fanns inget att ta.`,
    );
  }
  if (s.boosters) s.boosters.pending = [];
  return { deltas, notes };
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

// ---------- Resan ----------

function resanRound(s: GameState): ResanRound {
  if (s.phase !== "round" || s.round?.kind !== "resan") fail("Det är ingen resa just nu.");
  return s.round;
}

function resanAnswer(s: GameState, playerId: string, text: string, ctx: Ctx): void {
  const r = resanRound(s);
  if (r.step !== "clues") fail("Resan är redan slut.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  if (r.answers[teamId]) fail("Ni har redan stoppat tåget.");
  const points = RESAN_POINTS[r.clueIndex];
  if (Object.values(r.answers).some((x) => x.points === points)) {
    fail(`Ett annat lag har redan stoppat på ${points} poäng. Vänta på nästa ledtråd.`);
  }
  const clean = text.trim().slice(0, 60);
  if (!clean) fail("Skriv ert svar först.");
  r.answers[teamId] = { text: clean, points, verdict: "pending" };
  if (teamIds(s).every((id) => r.answers[id])) return finishResan(s, r, ctx);
  maybeNextClue(s, r, ctx);
}

/** Lag som fortfarande gissar kan be om nästa ledtråd direkt. När alla sådana lag bett om det kommer den. */
function resanNext(s: GameState, playerId: string, ctx: Ctx): void {
  const r = resanRound(s);
  if (r.step !== "clues") fail("Resan är redan slut.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  if (r.answers[teamId]) fail("Ni har redan stoppat tåget.");
  r.nextVotes ??= [];
  if (!r.nextVotes.includes(teamId)) r.nextVotes.push(teamId);
  maybeNextClue(s, r, ctx);
}

function maybeNextClue(s: GameState, r: ResanRound, ctx: Ctx): void {
  const waiting = teamIds(s).filter((id) => !r.answers[id]);
  if (waiting.length && waiting.every((id) => r.nextVotes?.includes(id))) resanDeadline(s, r, ctx);
}

function finishResan(s: GameState, r: ResanRound, ctx: Ctx): void {
  const trip = byId(ctx.bank.trips, r.tripId);
  for (const a of Object.values(r.answers)) {
    a.verdict = matches(a.text, [trip.answer, ...(trip.accept ?? [])]) ? "correct" : "pending";
  }
  r.step = "reveal";
  const anyPending = Object.values(r.answers).some((a) => a.verdict === "pending");
  s.deadline = anyPending ? ctx.now + ms(SECONDS.resanJudging) : null;
}

function judge(s: GameState, playerId: string, targetTeamId: string, ok: boolean, ctx: Ctx): void {
  const r = resanRound(s);
  if (r.step !== "reveal") fail("Det finns inget att döma just nu.");
  const me = player(s, playerId);
  if (!me.teamId) fail("Du är inte med i något lag.");
  if (me.teamId === targetTeamId) fail("Ett annat lag dömer ert svar.");
  const a = r.answers[targetTeamId];
  if (!a || a.verdict !== "pending") fail("Svaret är redan dömt.");
  a.verdict = ok ? "correct" : "wrong";
  if (!Object.values(r.answers).some((x) => x.verdict === "pending")) {
    s.deadline = null;
  }
}

function resanDeadline(s: GameState, r: ResanRound, ctx: Ctx): void {
  if (r.step === "clues") {
    r.nextVotes = [];
    if (r.clueIndex < RESAN_POINTS.length - 1) {
      r.clueIndex++;
      s.deadline = ctx.now + ms(SECONDS.resanClue);
    } else {
      finishResan(s, r, ctx);
    }
    return;
  }
  const pending = Object.values(r.answers).filter((a) => a.verdict === "pending");
  if (pending.length) {
    // Tiden för att döma gick ut: odömda svar räknas som fel, sedan väntar vi på Fortsätt.
    for (const a of pending) a.verdict = "wrong";
    s.deadline = null;
    return;
  }
  const deltas: Record<string, number> = {};
  for (const [teamId, a] of Object.entries(r.answers)) deltas[teamId] = a.verdict === "correct" ? a.points : 0;
  endRound(s, "resan", deltas, ctx);
}

// ---------- Topp 10 ----------

function topp10Round(s: GameState): Topp10Round {
  if (s.phase !== "round" || s.round?.kind !== "topp10") fail("Det är ingen Topp 10 just nu.");
  return s.round;
}

function matchSlot(r: Topp10Round, text: string, ctx: Ctx): { slot: number; duplicate: boolean } | null {
  const list = byId(ctx.bank.lists, r.listId);
  const slot = bestMatch(text, list.answers.map((a) => [a.text, ...(a.accept ?? [])]));
  return slot === null ? null : { slot, duplicate: r.found[slot] !== null };
}

/** Nästa lag i tur som fortfarande är med, med början efter det lag som just svarade. */
function nextActiveTeam(s: GameState, r: Topp10Round, after: string): string | null {
  const ids = teamIds(s);
  const i = ids.indexOf(after);
  for (let k = 1; k <= ids.length; k++) {
    const id = ids[(i + k) % ids.length];
    if (r.teams[id]?.status === "active") return id;
  }
  return null;
}

function topp10Done(s: GameState, r: Topp10Round, ctx: Ctx): void {
  r.step = "done";
  s.deadline = null;
}

/** Turen går vidare till nästa lag som är kvar. Är ingen kvar är omgången slut. */
function topp10NextTurn(s: GameState, r: Topp10Round, ctx: Ctx): void {
  const next = nextActiveTeam(s, r, r.turnTeamId);
  if (!next) return topp10Done(s, r, ctx);
  r.turnTeamId = next;
  // Har laget poäng i potten får det först välja: chansa vidare eller stanna och spara potten.
  if (r.teams[next].pot > 0) {
    r.step = "decide";
    s.deadline = ctx.now + ms(SECONDS.topp10Decide);
    return;
  }
  r.step = "answer";
  s.deadline = ctx.now + ms(SECONDS.topp10Answer);
}

function topp10Bust(s: GameState, r: Topp10Round, ctx: Ctx): void {
  const t = r.teams[r.turnTeamId];
  t.pot = 0;
  t.status = "busted";
  topp10NextTurn(s, r, ctx);
}

function topp10Answer(s: GameState, playerId: string, text: string, ctx: Ctx): void {
  const r = topp10Round(s);
  if (r.step !== "answer") fail("Det är inte dags att svara just nu.");
  const teamId = captainTeam(s, playerId);
  if (teamId !== r.turnTeamId) fail("Det är inte ert lag som svarar.");
  const clean = text.trim().slice(0, 60);
  if (!clean) fail("Skriv ett svar först.");

  const m = matchSlot(r, clean, ctx);
  if (m?.duplicate) {
    r.feed.push({ teamId, text: clean, result: "duplicate" });
    return;
  }
  if (!m) {
    r.feed.push({ teamId, text: clean, result: "wrong" });
    return topp10Bust(s, r, ctx);
  }
  r.found[m.slot] = teamId;
  r.teams[teamId].pot++;
  r.feed.push({ teamId, text: clean, result: "correct" });
  if (r.found.every((f) => f !== null)) {
    // Alla svar hittade: lag som fortfarande är med sparar sina pottar.
    for (const t of Object.values(r.teams)) if (t.status === "active") t.status = "stopped";
    return topp10Done(s, r, ctx);
  }
  topp10NextTurn(s, r, ctx);
}

function topp10Decide(s: GameState, playerId: string, cont: boolean, ctx: Ctx): void {
  const r = topp10Round(s);
  if (r.step !== "decide") fail("Det finns inget att välja just nu.");
  const teamId = captainTeam(s, playerId);
  if (teamId !== r.turnTeamId) fail("Det är inte ert lag som väljer.");
  if (!cont) {
    r.teams[teamId].status = "stopped";
    return topp10NextTurn(s, r, ctx);
  }
  r.step = "answer";
  s.deadline = ctx.now + ms(SECONDS.topp10Answer);
}

function topp10Deadline(s: GameState, r: Topp10Round, ctx: Ctx): void {
  switch (r.step) {
    case "answer":
      r.feed.push({ teamId: r.turnTeamId, text: "", result: "timeout" });
      return topp10Bust(s, r, ctx);
    case "decide":
      r.teams[r.turnTeamId].status = "stopped";
      return topp10NextTurn(s, r, ctx);
    case "done": {
      const deltas: Record<string, number> = {};
      for (const [id, t] of Object.entries(r.teams)) deltas[id] = t.status === "stopped" ? t.pot : 0;
      return endRound(s, "topp10", deltas, ctx);
    }
  }
}

// ---------- Tidslinjen ----------

function timelineRound(s: GameState): TimelineRound {
  if (s.phase !== "round" || s.round?.kind !== "tidslinjen") fail("Det är ingen tidslinje just nu.");
  return s.round;
}

function yearOf(ctx: Ctx, id: string): number {
  return byId(ctx.bank.events, id).year;
}

/** Rätt placering = händelsens år ligger mellan grannarnas år (samma år räknas som rätt). */
export function isCorrectPlacement(years: number[], position: number, year: number): boolean {
  const before = position > 0 ? years[position - 1] : -Infinity;
  const after = position < years.length ? years[position] : Infinity;
  return before <= year && year <= after;
}

function activeTeams(r: TimelineRound): string[] {
  return Object.keys(r.teams).filter((id) => r.teams[id].status === "active");
}

function timelinePlace(s: GameState, playerId: string, position: number, ctx: Ctx): void {
  const r = timelineRound(s);
  if (r.step !== "place") fail("Det är inte dags att placera nu.");
  const teamId = captainTeam(s, playerId);
  const t = r.teams[teamId];
  if (!t || t.status !== "active") fail("Ert lag är klart i den här omgången.");
  if (!Number.isInteger(position) || position < 0 || position > t.timeline.length) fail("Ogiltig plats.");
  t.placement = position;
  if (activeTeams(r).every((id) => r.teams[id].placement !== null)) evaluateTimeline(s, r, ctx);
}

function evaluateTimeline(s: GameState, r: TimelineRound, ctx: Ctx): void {
  const eventId = r.events[r.index];
  const year = yearOf(ctx, eventId);
  for (const id of activeTeams(r)) {
    const t = r.teams[id];
    const years = t.timeline.map((e) => yearOf(ctx, e));
    const correct = t.placement !== null && isCorrectPlacement(years, t.placement, year);
    t.result = {
      index: r.index,
      eventId,
      correct,
      placement: t.placement,
      timeline: [...t.timeline],
      roundCards: [...t.roundCards],
    };
    if (correct) {
      t.timeline.splice(t.placement!, 0, eventId);
      t.roundCards.push(eventId);
    } else {
      t.timeline = t.timeline.filter((e) => !t.roundCards.includes(e));
      t.roundCards = [];
      t.status = "busted";
    }
    t.decided = false;
  }
  const stillActive = activeTeams(r);
  if (!stillActive.length) return timelineDone(s, r, ctx);
  if (r.index + 1 >= r.events.length) {
    for (const id of stillActive) r.teams[id].status = "finished";
    return timelineDone(s, r, ctx);
  }
  r.step = "decide";
  s.deadline = ctx.now + ms(SECONDS.timelineDecide);
}

function timelineDecide(s: GameState, playerId: string, cont: boolean, ctx: Ctx): void {
  const r = timelineRound(s);
  if (r.step !== "decide") fail("Det finns inget att välja just nu.");
  const teamId = captainTeam(s, playerId);
  const t = r.teams[teamId];
  if (!t || t.status !== "active" || t.decided) fail("Ert lag har redan valt.");
  if (cont) t.decided = true;
  else t.status = "stopped";
  if (activeTeams(r).every((id) => r.teams[id].decided)) advanceTimeline(s, r, ctx);
}

function advanceTimeline(s: GameState, r: TimelineRound, ctx: Ctx): void {
  const active = activeTeams(r);
  if (!active.length) return timelineDone(s, r, ctx);
  r.index++;
  for (const id of active) {
    r.teams[id].placement = null;
    r.teams[id].decided = false;
  }
  r.step = "place";
  s.deadline = ctx.now + ms(SECONDS.timelinePlace);
}

function timelineDone(s: GameState, r: TimelineRound, ctx: Ctx): void {
  r.step = "done";
  s.deadline = null;
}

function timelineDeadline(s: GameState, r: TimelineRound, ctx: Ctx): void {
  switch (r.step) {
    case "place":
      return evaluateTimeline(s, r, ctx);
    case "decide":
      for (const id of activeTeams(r)) if (!r.teams[id].decided) r.teams[id].status = "stopped";
      return advanceTimeline(s, r, ctx);
    case "done": {
      const deltas: Record<string, number> = {};
      for (const [id, t] of Object.entries(r.teams)) deltas[id] = t.roundCards.length;
      return endRound(s, "tidslinjen", deltas, ctx);
    }
  }
}

// ---------- Final: Allt eller inget ----------

function startFinal(s: GameState, ctx: Ctx): void {
  const q = pick(ctx.bank.finals, s, ctx);
  s.phase = "final";
  s.roundNo = s.settings.rounds + 1;
  s.final = { step: "bet", questionId: q.id, bets: {}, answers: {}, deltas: {} };
  s.deadline = ctx.now + ms(SECONDS.finalBet);
}

function finalBet(s: GameState, playerId: string, amount: number, ctx: Ctx): void {
  const f = s.final;
  if (s.phase !== "final" || !f || f.step !== "bet") fail("Det är inte dags att satsa.");
  const teamId = captainTeam(s, playerId);
  const max = Math.max(0, team(s, teamId).score);
  if (!Number.isInteger(amount) || amount < 0 || amount > max) fail(`Satsa mellan 0 och ${max} poäng.`);
  f.bets[teamId] = amount;
  if (teamIds(s).every((id) => id in f.bets)) finalQuestion(s, ctx);
}

function finalQuestion(s: GameState, ctx: Ctx): void {
  const f = s.final!;
  for (const id of teamIds(s)) if (!(id in f.bets)) f.bets[id] = 0;
  f.step = "question";
  s.deadline = ctx.now + ms(SECONDS.finalQuestion);
}

function finalAnswer(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const f = s.final;
  if (s.phase !== "final" || !f || f.step !== "question") fail("Det är inte dags att svara.");
  const teamId = captainTeam(s, playerId);
  if (teamId in f.answers) fail("Ni har redan svarat.");
  const q = byId(ctx.bank.finals, f.questionId);
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail("Ogiltigt svar.");
  f.answers[teamId] = option;
  if (teamIds(s).every((id) => id in f.answers)) finalShowAnswers(s);
}

/** Allas svar visas. Rätt svar och poäng kommer först när värden trycker Avslöja svaret. */
function finalShowAnswers(s: GameState): void {
  s.final!.step = "answers";
  s.deadline = null;
}

function finalReveal(s: GameState, ctx: Ctx): void {
  const f = s.final!;
  const q = byId(ctx.bank.finals, f.questionId);
  for (const t of s.teams) {
    const bet = f.bets[t.id] ?? 0;
    const delta = f.answers[t.id] === q.correct ? bet : -bet;
    f.deltas[t.id] = delta;
    t.score += delta;
  }
  (s.log ??= []).push({ category: "final", deltas: { ...f.deltas } });
  f.step = "reveal";
  s.deadline = null;
}

function leaders(s: GameState): string[] {
  const best = Math.max(...s.teams.map((t) => t.score));
  return s.teams.filter((t) => t.score === best).map((t) => t.id);
}

function afterFinal(s: GameState, ctx: Ctx): void {
  const top = leaders(s);
  if (top.length > 1) {
    const q = pick(ctx.bank.tiebreaks, s, ctx);
    s.phase = "tiebreak";
    s.tiebreak = { step: "question", questionId: q.id, teamIds: top, answers: {} };
    s.deadline = ctx.now + ms(SECONDS.tiebreakQuestion);
  } else {
    finish(s, top);
  }
}

function finish(s: GameState, winners: string[]): void {
  s.phase = "finished";
  s.winners = winners;
  s.deadline = null;
}

function tiebreakAnswer(s: GameState, playerId: string, value: number, ctx: Ctx): void {
  const tb = s.tiebreak;
  if (s.phase !== "tiebreak" || !tb || tb.step !== "question") fail("Det är ingen utslagsfråga just nu.");
  const teamId = captainTeam(s, playerId);
  if (!tb.teamIds.includes(teamId)) fail("Ert lag är inte med i utslagsfrågan.");
  if (teamId in tb.answers) fail("Ni har redan svarat.");
  if (!Number.isFinite(value)) fail("Skriv ett tal.");
  tb.answers[teamId] = value;
  if (tb.teamIds.every((id) => id in tb.answers)) tiebreakShowAnswers(s);
}

function tiebreakShowAnswers(s: GameState): void {
  s.tiebreak!.step = "answers";
  s.deadline = null;
}

function tiebreakReveal(s: GameState, ctx: Ctx): void {
  const tb = s.tiebreak!;
  const q = byId(ctx.bank.tiebreaks, tb.questionId);
  const answered = tb.teamIds.filter((id) => id in tb.answers);
  let winners = tb.teamIds;
  if (answered.length) {
    const dist = (id: string) => Math.abs(tb.answers[id] - q.answer);
    const best = Math.min(...answered.map(dist));
    winners = answered.filter((id) => dist(id) === best);
  }
  s.winners = winners;
  tb.step = "reveal";
  s.deadline = null;
}

// ---------- Tid ----------

export function isSkippable(s: GameState): boolean {
  if (s.phase === "standings" || s.phase === "intro") return true;
  if (s.phase === "final") return s.final?.step === "answers" || s.final?.step === "reveal";
  if (s.phase === "tiebreak") return s.tiebreak?.step === "answers" || s.tiebreak?.step === "reveal";
  if (s.phase !== "round" || !s.round) return false;
  const r = s.round;
  switch (r.kind) {
    case "resan":
      return r.step === "reveal" && !Object.values(r.answers).some((a) => a.verdict === "pending");
    case "procenten":
    case "hjarnslappet":
    case "litar":
      return r.step === "reveal";
    case "duellen":
      return r.step === "ready" || r.step === "result" || r.step === "done";
    case "narmast":
      return r.step === "result" || r.step === "done";
    case "musik":
      return r.step === "result" || r.step === "done";
    case "flocken":
      return r.step === "result" || r.step === "done";
    case "tiokampen":
    case "sport":
    case "skalan":
    case "film":
      return r.step === "result" || r.step === "done";
    case "girig":
      return r.step === "talk" || r.step === "result" || r.step === "done";
    case "hinderbana":
    case "datten":
      return r.step === "ready" || r.step === "done";
    default:
      return r.step === "done";
  }
}

/** Kör allt som ska hända när en tidsgräns gått ut. */
export function tick(state: GameState, ctx: Ctx): GameState {
  const s = state;
  for (let guard = 0; guard < 50 && s.deadline !== null && ctx.now >= s.deadline; guard++) {
    onDeadline(s, ctx);
  }
  return s;
}

function onDeadline(s: GameState, ctx: Ctx): void {
  switch (s.phase) {
    case "choose": {
      const options = availableCategories(s);
      return beginIntro(s, options[Math.floor(ctx.rand() * options.length)]);
    }
    case "intro":
      return startRound(s, s.introCategory!, ctx);
    case "round": {
      const r = s.round!;
      switch (r.kind) {
        case "resan":
          return resanDeadline(s, r, ctx);
        case "topp10":
          return topp10Deadline(s, r, ctx);
        case "tidslinjen":
          return timelineDeadline(s, r, ctx);
        case "procenten":
          return percentDeadline(s, r, ctx);
        case "hjarnslappet":
          return brainDeadline(s, r, ctx);
        case "litar":
          return trustDeadline(s, r, ctx);
        case "duellen":
          return duelDeadline(s, r, ctx);
        case "pingpong":
          return pingDeadline(s, r, ctx);
        case "narmast":
          return nearDeadline(s, r, ctx);
        case "musik":
          return musicDeadline(s, r, ctx);
        case "flocken":
          return flockDeadline(s, r, ctx);
        case "tiokampen":
          return tenDeadline(s, r, ctx);
        case "sport":
          return sportDeadline(s, r, ctx);
        case "skalan":
          return scaleDeadline(s, r, ctx);
        case "girig":
          return greedDeadline(s, r, ctx);
        case "hinderbana":
          return hurdleDeadline(s, r, ctx);
        case "film":
          return filmDeadline(s, r, ctx);
        case "knuffrummen":
          return pushDeadline(s, r, ctx);
        case "datten":
          return tagDeadline(s, r, ctx);
      }
      return;
    }
    case "standings":
      if (s.mini) return backToLobby(s);
      if (s.roundNo >= s.settings.rounds) return startFinal(s, ctx);
      s.roundNo++;
      s.chooserIndex++;
      return beginChoose(s, ctx.now);
    case "final": {
      const f = s.final!;
      if (f.step === "bet") return finalQuestion(s, ctx);
      if (f.step === "question") return finalShowAnswers(s);
      if (f.step === "answers") return finalReveal(s, ctx);
      return afterFinal(s, ctx);
    }
    case "tiebreak": {
      const tb = s.tiebreak!;
      if (tb.step === "question") return tiebreakShowAnswers(s);
      if (tb.step === "answers") return tiebreakReveal(s, ctx);
      return finish(s, s.winners ?? tb.teamIds);
    }
    default:
      s.deadline = null;
  }
}

// ---------- Vad varje mobil får se ----------

export function viewFor(s: GameState, playerId: string | null, bank: Bank, now: number): View {
  const me = playerId ? s.players.find((p) => p.id === playerId) : undefined;
  const myTeam = me?.teamId ?? null;
  // I lobbyn räknas bara lag med spelare, eftersom tomma lag försvinner vid start.
  const playing = s.phase === "lobby" ? { ...s, teams: filledTeams(s) } : s;
  return {
    code: s.code,
    phase: s.phase,
    serverNow: now,
    deadline: s.deadline,
    me: me
      ? {
          id: me.id,
          name: me.name,
          teamId: myTeam,
          isHost: s.hostId === me.id,
          isCaptain: !!myTeam && captainOf(s, myTeam) === me.id,
        }
      : null,
    hostId: s.hostId,
    players: s.players.map(({ id, name, teamId, connected }) => ({ id, name, teamId, connected })),
    teams: s.teams.map((t) => ({ ...t, captainId: captainOf(s, t.id) })),
    settings: s.settings,
    customLyrics: me && s.hostId === me.id ? (s.customLyrics?.length ?? 0) : undefined,
    roundNo: s.roundNo,
    mini: !!s.mini,
    chooserTeamId: s.phase === "lobby" ? null : chooserTeamId(s),
    // Avstängda kategorier gäller bara det vanliga quizet. Som minispel går alla att spela.
    categories: CATEGORY_IDS.filter((id) => s.phase === "lobby" || s.mini || !isOff(s, id)).map((id) => ({
      id,
      ...CATEGORY_INFO[id],
      usesLeft: s.mini ? MAX_USES_PER_CATEGORY : MAX_USES_PER_CATEGORY - (s.categoryUses[id] ?? 0),
      blocked: blockedReason(playing, id) ?? undefined,
    })),
    currentCategory: s.round?.kind ?? s.introCategory ?? null,
    round: s.round ? roundView(s, s.round, myTeam, playerId, bank) : null,
    lastRoundResult: s.lastRoundResult,
    boosters: { used: s.boosters?.used ?? {}, pending: s.boosters?.pending ?? [], open: boostersOpen(s) },
    final: finalView(s, myTeam, bank),
    tiebreak: tiebreakView(s, myTeam, bank),
    winners: s.winners,
    log: s.phase === "finished" ? s.log : undefined,
    fastest: s.phase === "finished" ? (s.fastest ?? null) : undefined,
    myVotes: s.phase === "finished" && playerId ? (s.votes?.[playerId] ?? {}) : undefined,
  };
}

function roundView(
  s: GameState,
  r: GameState["round"] & {},
  myTeam: string | null,
  playerId: string | null,
  bank: Bank,
): RoundView {
  switch (r.kind) {
    case "procenten":
      return percentView(r, myTeam, bank);
    case "hjarnslappet":
      return brainView(r, myTeam, bank);
    case "litar":
      return trustView(r, myTeam, playerId, bank);
    case "duellen":
      return duelView(s, r, bank);
    case "pingpong":
      return pingView(s, r, bank);
    case "narmast":
      return nearView(r, myTeam, bank);
    case "musik":
      return musicView(s, r, bank);
    case "flocken":
      return flockView(s, r, playerId, bank);
    case "tiokampen":
      return tenView(r, bank);
    case "sport":
      return sportView(s, r, myTeam, bank);
    case "skalan":
      return scaleView(s, r, playerId, bank);
    case "girig":
      return greedView(s, r, myTeam);
    case "hinderbana":
      return hurdleView(s, r);
    case "film":
      return filmView(r, myTeam, bank);
    case "knuffrummen":
      return pushView(r, myTeam, bank);
    case "datten":
      return tagView(s, r);
  }
  if (r.kind === "resan") {
    const trip = byId(bank.trips, r.tripId);
    const revealed = r.step === "reveal";
    const answers: Extract<RoundView, { kind: "resan" }>["answers"] = {};
    for (const [id, a] of Object.entries(r.answers)) {
      answers[id] = revealed || id === myTeam ? { points: a.points, text: a.text, verdict: revealed ? a.verdict : undefined } : { points: a.points };
    }
    return {
      kind: "resan",
      step: r.step,
      clues: trip.clues.slice(0, revealed ? trip.clues.length : r.clueIndex + 1),
      clueIndex: r.clueIndex,
      currentPoints: RESAN_POINTS[r.clueIndex],
      answers,
      correctAnswer: revealed ? trip.answer : undefined,
      image: revealed ? trip.image : undefined,
      hintImage: !revealed && trip.image ? `/api/trip-image/${trip.id}` : undefined,
      nextVotes: r.nextVotes ?? [],
    };
  }
  if (r.kind === "topp10") {
    const list = byId(bank.lists, r.listId);
    return {
      kind: "topp10",
      step: r.step,
      question: list.question,
      turnTeamId: r.turnTeamId,
      teams: r.teams,
      slots: list.answers.map((a, i) =>
        r.found[i] !== null || r.step === "done" ? { text: a.text, teamId: r.found[i] } : null,
      ),
      feed: r.feed,
    };
  }
  const current = byId(bank.events, r.events[r.index]);
  const placing = r.step === "place";
  const teams: Extract<RoundView, { kind: "tidslinjen" }>["teams"] = {};
  const card = (e: string, roundCards: string[]): CardView => {
    const ev = byId(bank.events, e);
    return { id: ev.id, text: ev.text, year: ev.year, isNew: roundCards.includes(e) };
  };
  const resultView = (res: TimelineResult): TimelineResultView => {
    const timeline = res.timeline.map((e) => card(e, res.roundCards));
    const answer = card(res.eventId, []);
    const years = timeline.map((c) => c.year);
    let rightPlacement = 0;
    while (!isCorrectPlacement(years, rightPlacement, answer.year)) rightPlacement++;
    return { index: res.index, correct: res.correct, card: answer, placement: res.placement, rightPlacement, timeline };
  };
  for (const [id, t] of Object.entries(r.teams)) {
    teams[id] = {
      timeline: t.timeline.map((e) => card(e, t.roundCards)),
      status: t.status,
      placed: t.placement !== null,
      placement: !placing || id === myTeam ? t.placement : null,
      result: id === myTeam && t.result ? resultView(t.result) : null,
      decided: t.decided,
      roundCards: t.roundCards.length,
    };
  }
  void s;
  return {
    kind: "tidslinjen",
    step: r.step,
    index: r.index,
    total: r.events.length,
    current: { text: current.text, year: placing ? undefined : current.year },
    teams,
  };
}

function finalView(s: GameState, myTeam: string | null, bank: Bank): View["final"] {
  const f = s.final;
  if (!f || s.phase !== "final") return null;
  const q = byId(bank.finals, f.questionId);
  const reveal = f.step === "reveal";
  const open = reveal || f.step === "answers";
  const teams: NonNullable<View["final"]>["teams"] = {};
  for (const t of s.teams) {
    const mine = t.id === myTeam;
    teams[t.id] = {
      hasBet: t.id in f.bets,
      bet: open || mine ? f.bets[t.id] : undefined,
      hasAnswered: t.id in f.answers,
      answer: open || mine ? f.answers[t.id] : undefined,
      delta: reveal ? f.deltas[t.id] : undefined,
    };
  }
  return {
    step: f.step,
    question: f.step === "bet" ? undefined : q.question,
    options: f.step === "bet" ? undefined : q.options,
    correct: reveal ? q.correct : undefined,
    teams,
  };
}

function tiebreakView(s: GameState, myTeam: string | null, bank: Bank): View["tiebreak"] {
  const tb = s.tiebreak;
  if (!tb || s.phase !== "tiebreak") return null;
  const q = byId(bank.tiebreaks, tb.questionId);
  const reveal = tb.step === "reveal";
  const open = reveal || tb.step === "answers";
  const answers: NonNullable<View["tiebreak"]>["answers"] = {};
  for (const id of tb.teamIds) {
    answers[id] = { hasAnswered: id in tb.answers, value: open || id === myTeam ? tb.answers[id] : undefined };
  }
  return { step: tb.step, question: q.question, unit: q.unit, answer: reveal ? q.answer : undefined, teamIds: tb.teamIds, answers };
}
