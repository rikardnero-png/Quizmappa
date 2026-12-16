import { byId, captainTeam, endRound, fail, ms, pick, player, SECONDS, teamIds, type Ctx } from "../game";
import type { Bank, GameState, MusicRound, MusicView } from "../types";

export const MUSIC_PER_PART = 5;

function round(s: GameState): MusicRound {
  if (s.phase !== "round" || s.round?.kind !== "musik") fail("Det är ingen musikomgång just nu.");
  return s.round;
}

/** Tolka värdens egna rader: "textrad | låt | artist", en per rad. */
export function parseCustomLyrics(text: string): { text: string; song: string; by: string }[] {
  const out: { text: string; song: string; by: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const [line, song, by] = raw.split("|").map((x) => x.trim());
    if (!line || !song) continue;
    out.push({ text: line.slice(0, 200), song: song.slice(0, 80), by: (by ?? "").slice(0, 80) });
    if (out.length >= 40) break;
  }
  return out;
}

export function startMusic(s: GameState, ctx: Ctx): void {
  const lines: string[] = [];
  for (let i = 0; i < MUSIC_PER_PART; i++) lines.push(pick(ctx.bank.music.lines, s, ctx, lines).id);
  const clues: MusicRound["clues"] = [];
  // Värdens egna textrader först, i slumpad ordning och utan upprepning mellan omgångar.
  const own = (s.customLyrics ?? []).map((c, i) => ({ ...c, id: `egen-${i}-${c.song}` })).filter((c) => !s.used.includes(c.id));
  while (own.length && clues.length < MUSIC_PER_PART) {
    const c = own.splice(Math.floor(ctx.rand() * own.length), 1)[0];
    s.used.push(c.id);
    clues.push({ text: c.text, song: c.song, by: c.by, own: true });
  }
  const songsInPart1 = lines.map((id) => byId(ctx.bank.music.lines, id).song);
  const skip = ctx.bank.music.about.filter((c) => songsInPart1.includes(c.song) || clues.some((x) => x.song === c.song)).map((c) => c.id);
  const picked: string[] = [];
  while (clues.length < MUSIC_PER_PART) {
    const c = pick(ctx.bank.music.about, s, ctx, [...picked, ...skip]);
    picked.push(c.id);
    clues.push({ text: c.text, song: c.song, by: c.by });
  }
  const points: Record<string, number> = {};
  for (const id of teamIds(s)) points[id] = 0;
  s.round = { kind: "musik", lines, clues, part: "buzz", index: 0, step: "listen", buzz: null, votes: {}, verdict: null, points };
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
    case "result":
      r.buzz = null;
      r.votes = {};
      r.verdict = null;
      if (r.index + 1 < (r.part === "buzz" ? r.lines.length : r.clues.length)) {
        r.index++;
        r.step = "listen";
        s.deadline = ctx.now + ms(SECONDS.musicListen);
        return;
      }
      if (r.part === "buzz" && r.clues.length) {
        r.part = "lyric";
        r.index = 0;
        r.step = "listen";
        s.deadline = ctx.now + ms(SECONDS.musicListen);
        return;
      }
      r.step = "done";
      s.deadline = null;
      return;
    case "done":
      return endRound(s, "musik", { ...r.points }, ctx);
  }
}

export function musicView(s: GameState, r: MusicRound, bank: Bank): MusicView {
  const isLyric = r.part === "lyric";
  const item = isLyric ? r.clues[r.index] : byId(bank.music.lines, r.lines[r.index]);
  const line = isLyric ? r.clues[r.index].text : byId(bank.music.lines, r.lines[r.index]).line;
  const showAnswer = r.step === "judge" || r.step === "result";
  return {
    kind: "musik",
    part: r.part,
    step: r.step,
    index: r.index,
    total: isLyric ? r.clues.length : r.lines.length,
    line,
    own: isLyric ? !!r.clues[r.index].own : undefined,
    answer: showAnswer ? { song: item.song, by: item.by } : undefined,
    buzz: r.buzz,
    judges: judgesOf(s, r),
    voted: Object.keys(r.votes),
    verdict: r.verdict,
    points: r.points,
  };
}
