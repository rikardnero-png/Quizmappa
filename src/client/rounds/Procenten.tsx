import type { PercentLevel, PercentView } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerForm, TeamDot } from "./common";

const LEVELS: { level: PercentLevel; points: number }[] = [
  { level: 90, points: 1 },
  { level: 50, points: 2 },
  { level: 10, points: 4 },
  { level: 1, points: 8 },
];

export function ProcentenView({ ctx, r }: { ctx: Ctx; r: PercentView }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const mine = myTeam ? r.teams[myTeam] : undefined;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);

  return (
    <section>
      <h2 className="title">Procenten</h2>
      <p className="hint">
        Fråga {r.question + 1} av {r.total}
      </p>

      {r.step === "level" &&
        (mine?.hasLevel ? (
          <p className="locked">Ni valde {mine.level} %-nivån. Väntar på de andra lagen…</p>
        ) : captain ? (
          <>
            <p className="lead">Hur svår fråga vågar ni ta? Andelen visar hur många som brukar klara den.</p>
            <p className="hint">⚡ Laget som svarar rätt snabbast får 1 bonuspoäng.</p>
            <div className="options">
              {LEVELS.map((l) => (
                <button key={l.level} className="option" onClick={() => send({ type: "percentLevel", level: l.level })}>
                  <strong>{l.level} %</strong>
                  <br />
                  {l.points} {l.points === 1 ? "poäng" : "poäng"}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="hint">Prata ihop er. {myTeam && ctx.captainName(myTeam)} väljer svårighet.</p>
        ))}

      {r.step === "answer" && mine && (
        <>
          <div className="event-card">
            <span className="muted">{mine.level} %-frågan</span>
            <strong>{mine.puzzle}</strong>
          </div>
          {mine.hasAnswered ? (
            <p className="locked">Ert svar: {mine.answer}</p>
          ) : captain ? (
            <AnswerForm button="Svara" placeholder="Ert svar" onSubmit={(text) => send({ type: "percentAnswer", text })} />
          ) : (
            <p className="hint">Räkna tillsammans. {ctx.captainName(myTeam!)} skriver in svaret.</p>
          )}
        </>
      )}

      {r.step !== "reveal" && (
        <ul className="status-list">
          {view.teams
            .filter((t) => t.id !== myTeam)
            .map((t) => {
              const x = r.teams[t.id];
              return (
                <li key={t.id}>
                  <TeamDot color={t.color} /> {t.name}:{" "}
                  {r.step === "level" ? (x.hasLevel ? "har valt" : "funderar…") : `${x.level} %, ${x.hasAnswered ? "har svarat" : "räknar…"}`}
                </li>
              );
            })}
        </ul>
      )}

      {r.step === "reveal" && (
        <div className="reveal">
          <ul className="results">
            {view.teams.map((t) => {
              const x = r.teams[t.id];
              return (
                <li key={t.id} style={{ borderColor: t.color }}>
                  <span className="name">
                    {t.name} ({x.level} %)
                  </span>
                  {x.correct ? <span className="ok">Rätt</span> : <span className="bad">Fel</span>}
                  {x.bonus && <span className="bonus pop">⚡ Snabbast rätt +1</span>}
                  {x.seconds != null && <span className="given">svarade efter {x.seconds} s</span>}
                  <span className="given full">{x.puzzle}</span>
                  <span className="given full">
                    Svar: {x.answer ?? "inget"} · rätt svar: <strong>{x.correctAnswer}</strong>
                  </span>
                </li>
              );
            })}
          </ul>
          <HostSkip ctx={ctx} />
        </div>
      )}
    </section>
  );
}
