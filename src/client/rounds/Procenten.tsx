import type { PercentLevel, PercentView } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerForm, TeamDot } from "./common";

const LEVELS: { level: PercentLevel; points: number }[] = [
  { level: 90, points: 1 },
  { level: 50, points: 2 },
  { level: 10, points: 3 },
  { level: 1, points: 6 },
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

      {r.step === "level" && (() => {
        const chooserTeam = view.teams.find((t) => t.id === r.chooser);
        const iChoose = captain && myTeam === r.chooser;
        if (iChoose)
          return (
            <>
              <p className="lead">Ni väljer svårighet. Alla lag får samma fråga! Andelen visar hur många som brukar klara den.</p>
              <p className="hint">⚡ Svarar flera lag rätt får det snabbaste 1 bonuspoäng.</p>
              <AnswerBox label="Er tur! Välj svårighet">
                <div className="options">
                  {LEVELS.map((l) => (
                    <button key={l.level} className="option" onClick={() => send({ type: "percentLevel", level: l.level })}>
                      <strong>{l.level} %</strong>
                      <br />
                      {l.points} poäng
                    </button>
                  ))}
                </div>
              </AnswerBox>
            </>
          );
        return (
          <p className="lead">
            {chooserTeam && <TeamDot color={chooserTeam.color} />} <strong>{chooserTeam?.name}</strong>{" "}
            {myTeam === r.chooser ? `väljer svårighet. ${ctx.captainName(myTeam)} trycker.` : "väljer svårighet på frågan som alla lag får…"}
          </p>
        );
      })()}

      {r.step === "answer" && mine && (
        <>
          <div className="event-card">
            <span className="muted">
              {mine.level} %-frågan · {LEVELS.find((l) => l.level === mine.level)?.points} poäng
            </span>
            <strong>{mine.puzzle}</strong>
          </div>
          {mine.hasAnswered ? (
            <p className="locked">Ert svar: {mine.answer}</p>
          ) : captain ? (
            <AnswerBox label="Skriv ert svar">
              <AnswerForm button="Svara" placeholder="Ert svar" onSubmit={(text) => send({ type: "percentAnswer", text })} />
            </AnswerBox>
          ) : (
            <p className="hint">Klura tillsammans. {ctx.captainName(myTeam!)} skriver in svaret.</p>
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
                  {r.step === "level" ? (t.id === r.chooser ? "väljer…" : "väntar") : x.hasAnswered ? "har svarat" : "klurar…"}
                </li>
              );
            })}
        </ul>
      )}

      {r.step === "reveal" && (
        <div className="reveal">
          <div className="event-card">
            <span className="muted">{r.teams[r.chooser]?.level} %-frågan</span>
            <strong>{r.teams[r.chooser]?.puzzle}</strong>
            <span>
              Rätt svar: <strong>{r.teams[r.chooser]?.correctAnswer}</strong>
            </span>
          </div>
          <ul className="results">
            {view.teams.map((t) => {
              const x = r.teams[t.id];
              return (
                <li key={t.id} style={{ borderColor: t.color }}>
                  <span className="name">
                    {t.name}
                  </span>
                  {x.correct ? <span className="ok">Rätt</span> : <span className="bad">Fel</span>}
                  {x.bonus && <span className="bonus pop">⚡ Snabbast rätt +1</span>}
                  {x.seconds != null && <span className="given">svarade efter {x.seconds} s</span>}
                  <span className="given full">
                    Svar: {x.answer ?? "inget"}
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
