import { byId, captainTeam, endRound, fail, ms, pick, player, SECONDS, teamIds, type Ctx } from "../game";
import type { Bank, GameState, MusicRound, MusicView } from "../types";

export const MUSIC_PER_PART = 5;

function round(s: GameState): MusicRound {
  if (s.phase !== "round" || s.round?.kind !== "musik") fail("Det är ingen musikomgång just nu.");
  return s.round;
}

export function startMusic(s: GameState, ctx: Ctx): void {
  const lines: string[] = [];
  const words: string[] = [];
  for (let i = 0; i < MUSIC_PER_PART; i++) lines.push(pick(ctx.bank.music.lines, s, ctx, lines).id);
  const sameSong = ctx.bank.music.words.filter((w) => w.songId && lines.includes(w.songId)).map((w) => w.id);
  for (let i = 0; i < MUSIC_PER_PART; i++) words.push(pick(ctx.bank.music.words, s, ctx, [...words, ...sameSong]).id);
  const points: Record<string, number> = {};
  const wordAnswers: Record<string, number | null> = {};
  for (const id of teamIds(s)) {
    points[id] = 0;
    wordAnswers[id] = null;
  }
  s.round = { kind: "musik", lines, words, part: "buzz", index: 0, step: "listen", buzz: null, votes: {}, verdict: null, wordAnswers, points };
  s.deadline = ctx.now + ms(SECONDS.musicListen);
}

/** Lagen som dömer ett "Jag vet": alla andra lag. */
function judgesOf(s: GameState, r: MusicRound): string[] {
  return r.buzz ? teamIds(s).filter((id) => id !== r.buzz!.teamId) : [];
}

/** Vem som helst i ett lag kan trycka Jag vet. Först till kvarn. */
export function musicBuzz(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "listen") fail(r.buzz ? "Någon har redan tryckt." : "Det är inte dags att trycka nu.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  r.buzz = { teamId, playerId };
  r.votes = {};
  // Laget har 10 sekunder på sig att säga låten högt. Först därefter visas rätt svar.
  r.step = "answer";
  s.deadline = ctx.now + ms(SECONDS.musicAnswer);
}

/** Kaptenerna i de andra lagen säger om svaret som sades högt var rätt. */
export function musicJudge(s: GameState, playerId: string, ok: boolean, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "judge") fail("Det finns inget att döma just nu.");
  const teamId = captainTeam(s, playerId);
  if (!judgesOf(s, r).includes(teamId)) fail("Ett annat lag dömer.");
  r.votes[teamId] = ok;
  if (judgesOf(s, r).every((id) => id in r.votes)) decide(s, r);
  void ctx;
}

/** Majoriteten avgör; lika eller ingen röst räknas som rätt. */
function decide(s: GameState, r: MusicRound): void {
  const v = Object.values(r.votes);
  const wrong = v.filter((x) => !x).length;
  settle(s, r, wrong <= v.length - wrong);
}

function settle(s: GameState, r: MusicRound, ok: boolean): void {
  r.verdict = ok;
  if (r.buzz) r.points[r.buzz.teamId] = (r.points[r.buzz.teamId] ?? 0) + (ok ? 1 : -1);
  r.step = "result";
  s.deadline = null;
}

export function musicWord(s: GameState, playerId: string, option: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "word") fail("Det är inte dags att svara.");
  const teamId = captainTeam(s, playerId);
  if (r.wordAnswers[teamId] !== null && r.wordAnswers[teamId] !== undefined) fail("Ni har redan svarat.");
  const w = byId(ctx.bank.music.words, r.words[r.index]);
  if (!Number.isInteger(option) || option < 0 || option >= w.options.length) fail("Ogiltigt svar.");
  r.wordAnswers[teamId] = option;
  if (teamIds(s).every((id) => r.wordAnswers[id] !== null && r.wordAnswers[id] !== undefined)) wordResult(s, r, ctx);
}

function wordResult(s: GameState, r: MusicRound, ctx: Ctx): void {
  const w = byId(ctx.bank.music.words, r.words[r.index]);
  for (const [id, a] of Object.entries(r.wordAnswers)) if (a === w.correct) r.points[id] = (r.points[id] ?? 0) + 1;
  r.step = "wordResult";
  s.deadline = null;
}

export function musicDeadline(s: GameState, r: MusicRound, ctx: Ctx): void {
  switch (r.step) {
    case "listen":
      // Ingen tryckte: visa svaret utan poäng.
      r.buzz = null;
      r.verdict = null;
      r.step = "result";
      s.deadline = null;
      return;
    case "answer":
      if (!judgesOf(s, r).length) return settle(s, r, true);
      r.step = "judge";
      s.deadline = ctx.now + ms(SECONDS.musicJudge);
      return;
    case "judge":
      return decide(s, r);
    case "word":
      return wordResult(s, r, ctx);
    case "result":
      r.buzz = null;
      r.votes = {};
      r.verdict = null;
      if (r.index + 1 < r.lines.length) {
        r.index++;
        r.step = "listen";
        s.deadline = ctx.now + ms(SECONDS.musicListen);
        return;
      }
      r.part = "word";
      r.index = 0;
      r.step = "word";
      s.deadline = ctx.now + ms(SECONDS.musicWord);
      return;
    case "wordResult":
      for (const id of Object.keys(r.wordAnswers)) r.wordAnswers[id] = null;
      if (r.index + 1 < r.words.length) {
        r.index++;
        r.step = "word";
        s.deadline = ctx.now + ms(SECONDS.musicWord);
        return;
      }
      r.step = "done";
      s.deadline = null;
      return;
    case "done":
      return endRound(s, "musik", { ...r.points }, ctx);
  }
}

export function musicView(s: GameState, r: MusicRound, myTeam: string | null, bank: Bank): MusicView {
  const isWord = r.part === "word";
  const line = isWord ? byId(bank.music.words, r.words[r.index]) : null;
  const song = !isWord ? byId(bank.music.lines, r.lines[r.index]) : null;
  const showAnswer = !isWord && r.step !== "listen" && r.step !== "answer";
  const showWord = r.step === "wordResult";
  const answered: Record<string, boolean> = {};
  for (const [id, a] of Object.entries(r.wordAnswers)) answered[id] = a !== null && a !== undefined;
  return {
    kind: "musik",
    part: r.part,
    step: r.step,
    index: r.index,
    total: isWord ? r.words.length : r.lines.length,
    line: line ? line.line : song!.line,
    answer: showAnswer && song ? { song: song.song, by: song.by } : undefined,
    buzz: r.buzz,
    judges: judgesOf(s, r),
    voted: Object.keys(r.votes),
    verdict: r.verdict,
    options: line?.options,
    correct: showWord && line ? line.correct : undefined,
    answered,
    myWord: myTeam ? (r.wordAnswers[myTeam] ?? null) : null,
    wordAnswers: showWord ? { ...r.wordAnswers } : undefined,
    points: r.points,
  };
}
