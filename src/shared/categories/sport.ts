import { byId, endRound, fail, ms, pick, player, SECONDS, teamIds, type Ctx } from "../game";
import { bestMatch, matches } from "../text";
import { formatRecord } from "../sportFormat";
import type { Bank, GameState, SportLineup, SportQuestionType, SportRound, SportView } from "../types";

/** Två klubbmärken, två startelvor och två rekord per omgång, omväxlande. */
export const SPORT_ORDER: SportQuestionType[] = ["club", "lineup", "record", "club", "lineup", "record"];
export const SPORT_HIDDEN = 2;
/** Rätt klubb ger 2 poäng, varje rätt spelare 1, närmast rekordet 2 (delas inte, alla närmast får 2). */
export const SPORT_POINTS = { club: 2, player: 1, record: 2 };

function round(s: GameState): SportRound {
  if (s.phase !== "round" || s.round?.kind !== "sport") fail("Det är ingen Sport just nu.");
  return s.round;
}

function seconds(type: SportQuestionType): number {
  return type === "lineup" ? SECONDS.sportLineup : SECONDS.sportAnswer;
}

export function startSport(s: GameState, ctx: Ctx): void {
  const used: Record<SportQuestionType, string[]> = { club: [], lineup: [], record: [] };
  const questions: SportRound["questions"] = SPORT_ORDER.map((type) => {
    const list: { id: string }[] = type === "club" ? ctx.bank.sport.clubs : type === "lineup" ? ctx.bank.sport.lineups : ctx.bank.sport.records;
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
  s.deadline = ctx.now + ms(seconds(questions[0].type));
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
  if (q.type === "club") {
    const text = a.text?.trim().slice(0, 60);
    if (!text) fail("Skriv ert svar först.");
    r.answers[teamId] = { text };
  } else if (q.type === "lineup") {
    const names = (a.names ?? []).map((n) => n.trim().slice(0, 60)).slice(0, SPORT_HIDDEN);
    if (!names.some(Boolean)) fail("Skriv minst ett namn.");
    r.answers[teamId] = { names };
  } else {
    const value = Number(a.value);
    if (!Number.isFinite(value) || value <= 0 || value > 1e6) fail("Skriv ett tal.");
    r.answers[teamId] = { value };
  }
  if (teamIds(s).every((id) => r.answers[id])) result(s, r, ctx);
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
  if (q.type === "club") {
    const c = byId(bank.sport.clubs, q.id);
    for (const [id, a] of Object.entries(answers)) {
      const ok = !!a.text && matches(a.text, [c.answer, ...(c.accept ?? [])]);
      out[id] = { gained: ok ? SPORT_POINTS.club : 0, ok: [ok] };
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
  if (r.step === "answer") return result(s, r, ctx);
  if (r.step === "result") {
    if (r.index + 1 >= r.questions.length) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    r.answers = {};
    r.step = "answer";
    s.deadline = ctx.now + ms(seconds(r.questions[r.index].type));
    return;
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
  if (q.type === "club") {
    const c = byId(bank.sport.clubs, q.id);
    view.club = { badge: c.badge, hint: c.hint };
    correct = c.answer;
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
      const text = a.text ?? (a.names ? a.names.filter(Boolean).join(", ") : a.value !== undefined ? formatRecord(a.value, unit) : "");
      answers[id] = { text, gained: score[id]?.gained ?? 0, ok: score[id]?.ok ?? [] };
    }
    view.result = { correct, holder, answers };
  }
  return view;
}
