import { byId, endRound, fail, ms, pick, player, SECONDS, teamIds, type Ctx } from "../game";
import { matches } from "../text";
import type { Bank, FilmRound, FilmView, GameState } from "../types";

export const FILMS_PER_ROUND = 4;
/** Poängen sjunker för varje steg som ritas. Ett lag per nivå, som i Resan. */
export const FILM_POINTS = [3, 2, 1];

function round(s: GameState): FilmRound {
  if (s.phase !== "round" || s.round?.kind !== "film") fail("Det är ingen Gissa filmen just nu.");
  return s.round;
}

function beginFilm(s: GameState, r: FilmRound, ctx: Ctx): void {
  r.answers = {};
  r.step = "answer";
  r.level = 0;
  r.nextVotes = [];
  s.deadline = ctx.now + ms(SECONDS.filmStep);
}

export function startFilm(s: GameState, ctx: Ctx): void {
  const films: string[] = [];
  for (let i = 0; i < FILMS_PER_ROUND; i++) films.push(pick(ctx.bank.films, s, ctx, films).id);
  const points = Object.fromEntries(teamIds(s).map((id) => [id, 0]));
  s.round = { kind: "film", films, index: 0, step: "answer", level: 0, answers: {}, nextVotes: [], points };
  beginFilm(s, s.round, ctx);
}

/** Laget som får svara just nu, eller fel om laget redan har svarat på filmen. */
function openTeam(s: GameState, r: FilmRound, playerId: string): string {
  if (r.step !== "answer") fail("Det är inte dags att svara.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  if (r.answers[teamId]) fail("Ert lag har redan svarat.");
  return teamId;
}

export function filmAnswer(s: GameState, playerId: string, raw: string, ctx: Ctx): void {
  const r = round(s);
  const teamId = openTeam(s, r, playerId);
  const text = String(raw ?? "").trim().slice(0, 60);
  if (!text) fail("Skriv ert svar först.");
  const points = FILM_POINTS[r.level];
  if (Object.values(r.answers).some((a) => a.points === points)) {
    fail(`Ett annat lag har redan svarat på ${points} poäng. Vänta tills mer ritas.`);
  }
  const film = byId(ctx.bank.films, r.films[r.index]);
  r.answers[teamId] = { text, points, ok: matches(text, [film.answer, ...(film.accept ?? [])]) };
  maybeDrawMore(s, r, ctx);
}

/** Lag som inte svarat kan be om nästa steg direkt. När alla sådana bett om det ritas det. */
export function filmNext(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  const teamId = openTeam(s, r, playerId);
  if (!r.nextVotes.includes(teamId)) r.nextVotes.push(teamId);
  maybeDrawMore(s, r, ctx);
}

function maybeDrawMore(s: GameState, r: FilmRound, ctx: Ctx): void {
  const waiting = teamIds(s).filter((id) => !r.answers[id]);
  if (!waiting.length) return result(s, r);
  if (waiting.every((id) => r.nextVotes.includes(id))) drawMore(s, r, ctx);
}

function drawMore(s: GameState, r: FilmRound, ctx: Ctx): void {
  if (r.level + 1 >= FILM_POINTS.length) return result(s, r);
  r.level++;
  r.nextVotes = [];
  s.deadline = ctx.now + ms(SECONDS.filmStep);
}

function result(s: GameState, r: FilmRound): void {
  for (const [id, a] of Object.entries(r.answers)) if (a.ok) r.points[id] = (r.points[id] ?? 0) + a.points;
  r.step = "result";
  s.deadline = null;
}

export function filmDeadline(s: GameState, r: FilmRound, ctx: Ctx): void {
  if (r.step === "answer") return drawMore(s, r, ctx);
  if (r.step === "result") {
    if (r.index + 1 >= r.films.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    return beginFilm(s, r, ctx);
  }
  endRound(s, "film", { ...r.points }, ctx);
}

export function filmView(r: FilmRound, myTeam: string | null, bank: Bank): FilmView {
  const film = byId(bank.films, r.films[r.index]);
  const revealed = r.step !== "answer";
  const mine = myTeam ? r.answers[myTeam] : undefined;
  return {
    kind: "film",
    step: r.step,
    index: r.index,
    total: r.films.length,
    bg: film.bg,
    // Bara det som hittills ritats skickas, så att resten inte går att tjuvkika på.
    layers: revealed ? film.layers : film.layers.slice(0, r.level + 1),
    currentPoints: FILM_POINTS[r.level],
    taken: Object.fromEntries(Object.entries(r.answers).map(([id, a]) => [id, a.points])),
    nextVotes: r.nextVotes,
    myAnswer: mine && { text: mine.text, points: mine.points },
    points: r.points,
    result: revealed ? { title: film.answer, year: film.year, answers: r.answers } : undefined,
  };
}
