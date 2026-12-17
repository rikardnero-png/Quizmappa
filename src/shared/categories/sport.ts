import { byId, endRound, fail, ms, pick, player, SECONDS, teamIds, type Ctx } from "../game";
import { bestMatch, matches } from "../text";
import { formatRecord } from "../sportFormat";
import type { Bank, GameState, SportLineup, SportQuestionType, SportRound, SportView } from "../types";

/** Två idrottare, två startelvor och två rekord per omgång, omväxlande. */
export const SPORT_ORDER: SportQuestionType[] = ["athlete", "lineup", "record", "athlete", "lineup", "record"];
export const SPORT_HIDDEN = 2;
/** Varje rätt spelare ger 1, närmast rekordet 2 (alla som är lika nära får 2). */
export const SPORT_POINTS = { player: 1, record: 2 };
/** Gissa idrottaren: som Resan, men tre nivåer. Ett lag per nivå. */
export const ATHLETE_POINTS = [3, 2, 1];

function round(s: GameState): SportRound {
  if (s.phase !== "round" || s.round?.kind !== "sport") fail("Det är ingen Sport just nu.");
  return s.round;
}

function seconds(type: SportQuestionType): number {
  if (type === "athlete") return SECONDS.sportClue;
  return type === "lineup" ? SECONDS.sportLineup : SECONDS.sportAnswer;
}

function beginQuestion(s: GameState, r: SportRound, ctx: Ctx): void {
  r.answers = {};
  r.step = "answer";
  r.clueIndex = 0;
  r.nextVotes = [];
  s.deadline = ctx.now + ms(seconds(r.questions[r.index].type));
}

export function startSport(s: GameState, ctx: Ctx): void {
  const used: Record<SportQuestionType, string[]> = { athlete: [], lineup: [], record: [] };
  const questions: SportRound["questions"] = SPORT_ORDER.map((type) => {
    const list: { id: string }[] = type === "athlete" ? ctx.bank.sport.athletes : type === "lineup" ? ctx.bank.sport.lineups : ctx.bank.sport.records;
    const id = pick(list, s, ctx, used[type]).id;
    used[type].push(id);
    if (type !== "lineup") return { type, id };
    const count = byId(ctx.bank.sport.lineups, id).rows.flat().length;
    const hidden: number[] = [];
    while (hidden.length < SPORT_HIDDEN) {
      const i = Math.floor(ctx.rand() * count);
      if (!hidden.includes(i)) hidden.push(i);
    }
    return { type, id, hidden: hidden.sort((a, b) => a - b) };
  });
  const points: Record<string, number> = {};
  for (const id of teamIds(s)) points[id] = 0;
  s.round = { kind: "sport", questions, index: 0, step: "answer", answers: {}, points };
  beginQuestion(s, s.round, ctx);
}

export function sportAnswer(
  s: GameState,
  playerId: string,
  a: { text?: string; names?: string[]; value?: number },
  ctx: Ctx,
): void {
  const r = round(s);
  if (r.step !== "answer") fail("Det är inte dags att svara.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  if (r.answers[teamId]) fail("Ert lag har redan svarat.");
  const q = r.questions[r.index];
  if (q.type === "athlete") {
    const text = a.text?.trim().slice(0, 60);
    if (!text) fail("Skriv ert svar först.");
    const points = ATHLETE_POINTS[r.clueIndex ?? 0];
    if (Object.values(r.answers).some((x) => x.points === points)) {
      fail(`Ett annat lag har redan svarat på ${points} poäng. Vänta på nästa ledtråd.`);
    }
    r.answers[teamId] = { text, points };
  } else if (q.type === "lineup") {
    const names = (a.names ?? []).map((n) => n.trim().slice(0, 60)).slice(0, SPORT_HIDDEN);
    if (!names.some(Boolean)) fail("Skriv minst ett namn.");
    r.answers[teamId] = { names };
  } else {
    const value = Number(a.value);
    if (!Number.isFinite(value) || value <= 0 || value > 1e6) fail("Skriv ett tal.");
    r.answers[teamId] = { value };
  }
  if (teamIds(s).every((id) => r.answers[id])) return result(s, r, ctx);
  if (q.type === "athlete") maybeNextClue(s, r, ctx);
}

/** Lag som inte svarat kan be om nästa ledtråd direkt. När alla sådana bett om det kommer den. */
export function sportNext(s: GameState, playerId: string, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "answer" || r.questions[r.index].type !== "athlete") fail("Det finns ingen ledtråd att hoppa till.");
  const teamId = player(s, playerId).teamId;
  if (!teamId) fail("Du är inte med i något lag.");
  if (r.answers[teamId]) fail("Ni har redan svarat.");
  r.nextVotes ??= [];
  if (!r.nextVotes.includes(teamId)) r.nextVotes.push(teamId);
  maybeNextClue(s, r, ctx);
}

function maybeNextClue(s: GameState, r: SportRound, ctx: Ctx): void {
  const waiting = teamIds(s).filter((id) => !r.answers[id]);
  if (waiting.length && waiting.every((id) => r.nextVotes?.includes(id))) nextClue(s, r, ctx);
}

function nextClue(s: GameState, r: SportRound, ctx: Ctx): void {
  if ((r.clueIndex ?? 0) + 1 >= ATHLETE_POINTS.length) return result(s, r, ctx);
  r.clueIndex = (r.clueIndex ?? 0) + 1;
  r.nextVotes = [];
  s.deadline = ctx.now + ms(SECONDS.sportClue);
}

function accepted(l: SportLineup, name: string): string[] {
  const words = name.split(" ");
  const out = [name, ...(l.accept?.[name] ?? [])];
  if (words.length > 1) out.push(words.slice(1).join(" "), words[words.length - 1]);
  return out;
}

/** Vilka av de dolda spelarna laget fick rätt på (i de doldas ordning). */
export function lineupHits(l: SportLineup, hidden: number[], names: string[]): boolean[] {
  const all = l.rows.flat();
  const ok = hidden.map(() => false);
  for (const n of names) {
    if (!n) continue;
    const open = hidden.map((h, i) => (ok[i] ? [] : accepted(l, all[h])));
    const i = bestMatch(n, open);
    if (i !== null) ok[i] = true;
  }
  return ok;
}

/** Poäng per lag på en fråga, och vilka delar som var rätt. */
export function sportScore(r: SportRound, index: number, bank: Bank, answers = r.answers) {
  const q = r.questions[index];
  const out: Record<string, { gained: number; ok: boolean[] }> = {};
  if (q.type === "athlete") {
    const x = byId(bank.sport.athletes, q.id);
    for (const [id, a] of Object.entries(answers)) {
      const ok = !!a.text && matches(a.text, [x.answer, ...(x.accept ?? [])]);
      out[id] = { gained: ok ? (a.points ?? 0) : 0, ok: [ok] };
    }
  } else if (q.type === "lineup") {
    const l = byId(bank.sport.lineups, q.id);
    for (const [id, a] of Object.entries(answers)) {
      const ok = lineupHits(l, q.hidden ?? [], a.names ?? []);
      out[id] = { gained: ok.filter(Boolean).length * SPORT_POINTS.player, ok };
    }
  } else {
    const rec = byId(bank.sport.records, q.id);
    const dist = (v: number) => Math.round(Math.abs(v - rec.answer) * 1000);
    const given = Object.entries(answers).filter(([, a]) => typeof a.value === "number");
    const best = given.length ? Math.min(...given.map(([, a]) => dist(a.value!))) : null;
    for (const [id, a] of given) {
      const ok = dist(a.value!) === best;
      out[id] = { gained: ok ? SPORT_POINTS.record : 0, ok: [ok] };
    }
  }
  return out;
}

function result(s: GameState, r: SportRound, ctx: Ctx): void {
  for (const [id, x] of Object.entries(sportScore(r, r.index, ctx.bank))) r.points[id] = (r.points[id] ?? 0) + x.gained;
  r.step = "result";
  s.deadline = null;
}

export function sportDeadline(s: GameState, r: SportRound, ctx: Ctx): void {
  if (r.step === "answer") {
    if (r.questions[r.index].type === "athlete") return nextClue(s, r, ctx);
    return result(s, r, ctx);
  }
  if (r.step === "result") {
    if (r.index + 1 >= r.questions.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    return beginQuestion(s, r, ctx);
  }
  endRound(s, "sport", { ...r.points }, ctx);
}

export function sportView(s: GameState, r: SportRound, myTeam: string | null, bank: Bank): SportView {
  const q = r.questions[r.index];
  const showResult = r.step === "result";
  const answered: Record<string, boolean> = {};
  for (const id of teamIds(s)) answered[id] = !!r.answers[id];
  const view: SportView = {
    kind: "sport",
    step: r.step,
    index: r.index,
    total: r.questions.length,
    type: q.type,
    answered,
    myAnswer: myTeam ? r.answers[myTeam] : undefined,
    points: r.points,
  };
  let correct = "";
  let holder: string | undefined;
  let unit: "m" | "s" = "m";
  if (q.type === "athlete") {
    const x = byId(bank.sport.athletes, q.id);
    const taken: Record<string, number> = {};
    for (const [id, a] of Object.entries(r.answers)) taken[id] = a.points ?? 0;
    view.athlete = {
      clues: x.clues.slice(0, showResult ? x.clues.length : (r.clueIndex ?? 0) + 1),
      points: ATHLETE_POINTS[r.clueIndex ?? 0],
      taken,
      nextVotes: r.nextVotes ?? [],
    };
    correct = x.answer;
  } else if (q.type === "lineup") {
    const l = byId(bank.sport.lineups, q.id);
    const hidden = q.hidden ?? [];
    let k = 0;
    const rows = l.rows.map((row) => row.map((name) => (hidden.includes(k++) && !showResult ? null : name)));
    const all = l.rows.flat();
    view.lineup = { title: l.title, rows, hidden: showResult ? hidden.map((h) => all[h]) : [] };
    correct = hidden.map((h) => all[h]).join(" och ");
  } else {
    const rec = byId(bank.sport.records, q.id);
    view.record = { event: rec.event, unit: rec.unit };
    unit = rec.unit;
    correct = formatRecord(rec.answer, rec.unit);
    holder = rec.holder;
  }
  if (showResult) {
    const score = sportScore(r, r.index, bank);
    const answers: NonNullable<SportView["result"]>["answers"] = {};
    for (const [id, a] of Object.entries(r.answers)) {
      const text = a.text ? (a.points ? `${a.text} (på ${a.points} p)` : a.text) : (a.names ? a.names.filter(Boolean).join(", ") : a.value !== undefined ? formatRecord(a.value, unit) : "");
      answers[id] = { text, gained: score[id]?.gained ?? 0, ok: score[id]?.ok ?? [] };
    }
    view.result = { correct, holder, answers };
  }
  return view;
}
