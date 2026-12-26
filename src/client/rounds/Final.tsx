import { useState } from "react";
import { Confetti } from "../effects";
import { CategoryIcon } from "../icons";
import { CATEGORY_INFO, type CategoryId, type RoundLog, type View } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

export function FinalView({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const f = view.final!;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const myScore = Math.max(0, view.teams.find((t) => t.id === myTeam)?.score ?? 0);
  const [bet, setBet] = useState(0);
  const mine = myTeam ? f.teams[myTeam] : undefined;
  const open = f.step === "answers" || f.step === "reveal";

  return (
    <section>
      <h2 className="title">Final: Allt eller inget</h2>

      {f.step === "bet" && (
        <>
          <p className="lead">
            Satsa hemligt mellan 0 och hela er poäng. Rätt svar ger satsningen, fel drar av den. Frågan visas när alla satsat.
          </p>
          {mine?.hasBet ? (
            <p className="locked">Ni satsar {mine.bet} poäng.</p>
          ) : captain ? (
            <AnswerBox label="Lägg er satsning">
              <div className="bet">
                <strong>{bet} p</strong>
                <input type="range" min={0} max={myScore} value={bet} onChange={(e) => setBet(Number(e.target.value))} />
                <div className="row">
                  <button className="secondary small" onClick={() => setBet(0)}>
                    0
                  </button>
                  <button className="secondary small" onClick={() => setBet(Math.floor(myScore / 2))}>
                    Hälften
                  </button>
                  <button className="secondary small" onClick={() => setBet(myScore)}>
                    Allt
                  </button>
                </div>
                <button className="primary big" onClick={() => send({ type: "finalBet", amount: Math.min(bet, myScore) })}>
                  Lås satsningen
                </button>
              </div>
            </AnswerBox>
          ) : (
            <p className="hint">{myTeam && ctx.captainName(myTeam)} satsar för laget.</p>
          )}
        </>
      )}

      {f.step !== "bet" && (
        <>
          <p className="question">{f.question}</p>
          {f.step === "answers" && <p className="lead">Så här svarade lagen. Vem har rätt?</p>}
          <AnswerBox active={f.step === "question" && captain && !mine?.hasAnswered} label="Svara nu!">
            <div className="options">
              {f.options!.map((o, i) => {
                // När allas svar visas markeras inget alternativ, så att det inte ser ut som facit.
                const picked = f.step !== "answers" && mine?.answer === i;
                const correct = f.correct === i;
                return (
                  <button
                    key={i}
                    className={`option ${picked ? "picked" : ""} ${f.step === "answers" ? "shown" : ""} ${f.step === "reveal" && correct ? "correct" : ""}`}
                    disabled={f.step !== "question" || !captain || mine?.hasAnswered}
                    onClick={() => send({ type: "finalAnswer", option: i })}
                  >
                    {o}
                    {open && (
                      <span className="answer-teams">
                        {view.teams
                          .filter((t) => f.teams[t.id].answer === i)
                          .map((t) => (
                            <span key={t.id} style={{ background: t.color }}>
                              {t.name}
                            </span>
                          ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </AnswerBox>
          {f.step === "question" && !captain && !mine?.hasAnswered && (
            <p className="hint">{myTeam && ctx.captainName(myTeam)} svarar för laget.</p>
          )}
        </>
      )}

      <ul className="status-list">
        {view.teams.map((t) => {
          const x = f.teams[t.id];
          return (
            <li key={t.id}>
              <TeamDot color={t.color} /> {t.name}:{" "}
              {f.step === "reveal"
                ? `satsade ${x.bet}, ${x.delta! >= 0 ? "+" : ""}${x.delta}`
                : f.step === "answers"
                  ? `${x.answer === undefined ? "inget svar" : f.options![x.answer]}, satsar ${x.bet} p`
                  : f.step === "bet"
                    ? x.hasBet
                      ? "har satsat"
                      : "funderar…"
                    : x.hasAnswered
                      ? "har svarat"
                      : "funderar…"}
            </li>
          );
        })}
      </ul>
      {f.step === "answers" && <HostSkip ctx={ctx} label="Avslöja svaret" />}
      {f.step === "reveal" && <HostSkip ctx={ctx} />}
    </section>
  );
}

export function TiebreakView({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const tb = view.tiebreak!;
  const myTeam = view.me!.teamId;
  const inIt = !!myTeam && tb.teamIds.includes(myTeam);
  const captain = inIt && ctx.amCaptainOf(myTeam!);
  const [value, setValue] = useState("");
  const mine = myTeam ? tb.answers[myTeam] : undefined;

  return (
    <section>
      <h2 className="title">Oavgjort! Utslagsfråga</h2>
      <p className="lead">Närmast rätt svar vinner.</p>
      <p className="question">{tb.question}</p>
      {tb.step === "question" &&
        (mine?.hasAnswered ? (
          <p className="locked">
            Ert svar: {mine.value} {tb.unit}
          </p>
        ) : captain ? (
          <AnswerBox label="Skriv ert svar">
            <form
              className="answer-form"
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(value.replace(",", ".").replace(/\s/g, ""));
                if (value.trim() && Number.isFinite(n)) send({ type: "tiebreakAnswer", value: n });
              }}
            >
              <input inputMode="decimal" value={value} placeholder={tb.unit ?? "Tal"} onChange={(e) => setValue(e.target.value)} />
              <button className="primary">Svara</button>
            </form>
          </AnswerBox>
        ) : (
          <p className="hint">{inIt ? `${ctx.captainName(myTeam!)} svarar för laget.` : "De lag som delar ledningen svarar."}</p>
        ))}
      {tb.step !== "question" && (
        <>
          {tb.step === "answers" ? (
            <p className="lead">Så här svarade lagen. Vem är närmast?</p>
          ) : (
            <p className="answer-reveal">
              Rätt svar: <strong>
                {tb.answer} {tb.unit}
              </strong>
            </p>
          )}
          <ul className="status-list">
            {tb.teamIds.map((id) => (
              <li key={id}>
                <TeamDot color={ctx.teamColor(id)} /> {ctx.teamName(id)}: {tb.answers[id].value ?? "inget svar"}
                {view.winners?.includes(id) && " – närmast!"}
              </li>
            ))}
          </ul>
          <HostSkip ctx={ctx} label={tb.step === "answers" ? "Avslöja svaret" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}

export function FinishedView({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const winners = view.winners ?? [];
  const sorted = [...view.teams].sort((a, b) => b.score - a.score);
  return (
    <section className="finished">
      <Confetti />
      <div className="trophy">🏆</div>
      <h2 className="title">
        {winners.length === 1 ? `${ctx.teamName(winners[0])} vinner!` : `Delad seger: ${winners.map(ctx.teamName).join(" och ")}`}
      </h2>
      <ol className="standings">
        {sorted.map((t) => (
          <li key={t.id} style={{ borderColor: t.color }}>
            <span className="name">{t.name}</span>
            <strong>{t.score}</strong>
          </li>
        ))}
      </ol>
      {winners.length === 1 && sorted.length > 1 && sorted[0].score === sorted[1].score && (
        <p className="hint">Avgjort på utslagsfrågan.</p>
      )}
      <Highlights ctx={ctx} />
      <RoundTable ctx={ctx} />
      <Votes ctx={ctx} />
      {view.me!.isHost ? (
        <button className="primary big" onClick={() => send({ type: "newGame" })}>
          Spela igen med samma lag
        </button>
      ) : (
        <p className="hint">Värden kan starta ett nytt spel.</p>
      )}
    </section>
  );
}

function catName(c: RoundLog["category"]): string {
  return c === "final" ? "finalen" : CATEGORY_INFO[c].name;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

interface Highlight {
  icon: string;
  title: string;
  text: string;
  color?: string;
}

/** Höjdpunkter ur poänghistoriken. */
export function highlights(view: Pick<View, "teams" | "log" | "fastest" | "winners">, teamName: (id: string) => string): Highlight[] {
  const log = view.log ?? [];
  const ids = view.teams.map((t) => t.id);
  const color = (id: string) => view.teams.find((t) => t.id === id)?.color;
  const out: Highlight[] = [];
  if (!log.length) return out;

  // Största och tuffaste enskilda omgången.
  let best: { id: string; n: number; c: RoundLog["category"] } | null = null;
  let worst: { id: string; n: number; c: RoundLog["category"] } | null = null;
  for (const l of log)
    for (const id of ids) {
      const n = l.deltas[id] ?? 0;
      if (!best || n > best.n) best = { id, n, c: l.category };
      if (!worst || n < worst.n) worst = { id, n, c: l.category };
    }
  if (best && best.n > 0)
    out.push({ icon: "🚀", title: "Största poängrycket", text: `${teamName(best.id)} tog ${signed(best.n)} i ${catName(best.c)}`, color: color(best.id) });
  if (worst && worst.n < 0)
    out.push({ icon: "💥", title: "Tuffaste stunden", text: `${teamName(worst.id)} fick ${worst.n} i ${catName(worst.c)}`, color: color(worst.id) });

  if (view.fastest)
    out.push({
      icon: "⚡",
      title: "Snabbaste svaret",
      text: `${teamName(view.fastest.teamId)} svarade rätt på ${(view.fastest.ms / 1000).toFixed(1).replace(".", ",")} s i Hjärnsläppet`,
      color: color(view.fastest.teamId),
    });

  // Ledarbyten och comeback, utifrån ställningen efter varje omgång.
  const totals: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  let leader: string | null = null;
  let changes = 0;
  const wasLast = new Set<string>();
  for (const l of log) {
    for (const id of ids) totals[id] += l.deltas[id] ?? 0;
    const max = Math.max(...ids.map((id) => totals[id]));
    const min = Math.min(...ids.map((id) => totals[id]));
    const tops = ids.filter((id) => totals[id] === max);
    if (tops.length === 1 && tops[0] !== leader) {
      if (leader !== null) changes++;
      leader = tops[0];
    }
    if (max > min) ids.filter((id) => totals[id] === min).forEach((id) => wasLast.add(id));
  }
  const winner = view.winners?.length === 1 ? view.winners[0] : null;
  if (winner && wasLast.has(winner) && ids.length > 1)
    out.push({ icon: "🔥", title: "Comeback", text: `${teamName(winner)} låg sist en gång men vann ändå!`, color: color(winner) });
  if (changes > 0) out.push({ icon: "🔄", title: "Ledarbyten", text: `Ledningen bytte ägare ${changes} ${changes === 1 ? "gång" : "gånger"}.` });

  // Jämnaste omgången (minst skillnad, där någon fick poäng).
  let tight: { c: RoundLog["category"]; spread: number } | null = null;
  for (const l of log) {
    const ns = ids.map((id) => l.deltas[id] ?? 0);
    if (!ns.some((n) => n !== 0)) continue;
    const spread = Math.max(...ns) - Math.min(...ns);
    if (!tight || spread < tight.spread) tight = { c: l.category, spread };
  }
  if (tight && tight.spread <= 1 && ids.length > 1)
    out.push({ icon: "🤝", title: "Jämnaste omgången", text: `${catName(tight.c)[0].toUpperCase()}${catName(tight.c).slice(1)}: bara ${tight.spread === 0 ? "lika" : "1 poäng skilde"}.` });

  // Varje lags bästa kategori.
  for (const id of ids) {
    let top: { n: number; c: RoundLog["category"] } | null = null;
    for (const l of log) if (l.category !== "final" && (!top || (l.deltas[id] ?? 0) > top.n)) top = { n: l.deltas[id] ?? 0, c: l.category };
    if (top && top.n > 0) out.push({ icon: "⭐", title: `${possessive(teamName(id))} bästa`, text: `${catName(top.c)} (${signed(top.n)})`, color: color(id) });
  }
  return out;
}

function Highlights({ ctx }: { ctx: Ctx }) {
  const list = highlights(ctx.view, ctx.teamName);
  if (!list.length) return null;
  return (
    <div className="highlights">
      <h3>Höjdpunkter</h3>
      {list.map((h, i) => (
        <div key={i} className="highlight" style={{ borderColor: h.color ?? "rgba(255,255,255,.25)", animationDelay: `${0.3 + i * 0.15}s` }}>
          <span className="highlight-icon">{h.icon}</span>
          <div>
            <strong>{h.title}</strong>
            <p>{h.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Poäng per omgång, en rad per kategori. */
function RoundTable({ ctx }: { ctx: Ctx }) {
  const { view } = ctx;
  const log = view.log ?? [];
  if (!log.length) return null;
  return (
    <details className="round-table">
      <summary>Poäng omgång för omgång</summary>
      <table>
        <thead>
          <tr>
            <th />
            {view.teams.map((t) => (
              <th key={t.id} style={{ color: t.color }}>
                {t.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {log.map((l, i) => (
            <tr key={i}>
              <td>
                <CategoryIcon id={l.category} size={20} className="inline" /> {l.category === "final" ? "Finalen" : CATEGORY_INFO[l.category].name}
              </td>
              {view.teams.map((t) => (
                <td key={t.id} className={(l.deltas[t.id] ?? 0) < 0 ? "neg" : ""}>
                  {signed(l.deltas[t.id] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Tumme upp eller ner för kategorierna som spelades. Rösterna sparas från alla spel. */
function Votes({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const played = [...new Set((view.log ?? []).flatMap((l) => (l.category === "final" ? [] : [l.category])))] as CategoryId[];
  const [all, setAll] = useState(false);
  if (!played.length) return null;
  const totals = view.voteTotals ?? {};
  const mine = view.myVotes ?? {};
  const ranked = (Object.keys(CATEGORY_INFO) as CategoryId[])
    .map((c) => ({ c, up: totals[c]?.up ?? 0, down: totals[c]?.down ?? 0 }))
    .sort((a, b) => b.up - b.down - (a.up - a.down) || b.up - a.up);
  return (
    <div className="votes">
      <h3>Vad tyckte du om kategorierna?</h3>
      <p className="hint small">Rösterna sparas från alla spel, så att det syns vilka kategorier som är roligast.</p>
      <ul>
        {played.map((c) => (
          <li key={c}>
            <span className="vote-name">
              <CategoryIcon id={c} size={20} className="inline" /> {CATEGORY_INFO[c].name}
            </span>
            <button className={`vote ${mine[c] === 1 ? "on up" : ""}`} onClick={() => send({ type: "voteCategory", category: c, vote: mine[c] === 1 ? 0 : 1 })} aria-label="Tumme upp">
              👍
            </button>
            <button className={`vote ${mine[c] === -1 ? "on down" : ""}`} onClick={() => send({ type: "voteCategory", category: c, vote: mine[c] === -1 ? 0 : -1 })} aria-label="Tumme ner">
              👎
            </button>
          </li>
        ))}
      </ul>
      <button className="link" onClick={() => setAll(!all)}>
        {all ? "Dölj alla röster" : "Visa alla röster hittills"}
      </button>
      {all && (
        <ol className="vote-totals">
          {ranked.map(({ c, up, down }) => (
            <li key={c}>
              <span>
                <CategoryIcon id={c} size={20} className="inline" /> {CATEGORY_INFO[c].name}
              </span>
              <span>
                👍 {up} · 👎 {down}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** "Röda laget" → "Röda lagets", "Mats" → "Mats". */
function possessive(name: string): string {
  return /[sxz]$/i.test(name) ? name : `${name}s`;
}
