import type { RoundView } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerForm, TeamDot } from "./common";

type R = Extract<RoundView, { kind: "resan" }>;

/** Hur suddig bilden är vid varje ledtråd (px). */
const BLUR = [36, 24, 15, 9, 4];

export function ResanView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const mine = myTeam ? r.answers[myTeam] : undefined;
  const reveal = r.step === "reveal";
  const takenBy = Object.keys(r.answers).find((id) => r.answers[id].points === r.currentPoints);

  return (
    <section>
      <h2 className="title">Resan</h2>
      {!reveal && (
        <div className="points-now" key={r.currentPoints}>
          <strong>{r.currentPoints}</strong> poäng
        </div>
      )}
      {!reveal && r.hintImage && (
        <div className="hint-photo">
          <img
            src={r.hintImage}
            alt=""
            style={{ filter: `blur(${BLUR[Math.min(r.clues.length - 1, BLUR.length - 1)]}px) saturate(1.2)` }}
          />
        </div>
      )}
      <ol className="clues">
        {r.clues.map((c, i) => (
          <li key={i} className={i === r.clues.length - 1 && !reveal ? "latest" : ""}>
            <span className="clue-points">{[10, 8, 6, 4, 2][i]}</span>
            {c}
          </li>
        ))}
      </ol>

      {!reveal && myTeam && (
        <div className="action">
          {mine ? (
            <p className="locked">
              Ni stoppade tåget på {mine.points} poäng: <strong>{mine.text}</strong>
            </p>
          ) : takenBy ? (
            <p className="locked">
              {ctx.teamName(takenBy)} stoppade på {r.currentPoints} poäng. Ni kan stoppa först vid nästa ledtråd.
            </p>
          ) : (
            <>
              {ctx.amCaptainOf(myTeam) ? (
                <AnswerBox label="Svara här när ni vet">
                  <AnswerForm button="Stoppa tåget!" placeholder="Vilken plats?" onSubmit={(text) => send({ type: "resanAnswer", text })} />
                </AnswerBox>
              ) : (
                <p className="hint">Viska till {ctx.captainName(myTeam)}, som stoppar tåget när ni vet.</p>
              )}
              <button
                className="primary big continue-trip"
                disabled={r.nextVotes.includes(myTeam)}
                onClick={() => send({ type: "resanNext" })}
              >
                {r.nextVotes.includes(myTeam)
                  ? "Väntar på att de andra lagen också trycker…"
                  : r.clues.length >= 5
                    ? "Vi ger upp, visa svaret"
                    : "Fortsätt resan ⏭"}
              </button>
              {!r.nextVotes.includes(myTeam) && r.clues.length < 5 && (
                <p className="hint">När alla lag tryckt kommer nästa ledtråd direkt.</p>
              )}
            </>
          )}
        </div>
      )}

      {!reveal && (
        <ul className="status-list">
          {view.teams
            .filter((t) => t.id !== myTeam)
            .map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}:{" "}
                {r.answers[t.id] ? <strong>stoppade på {r.answers[t.id].points} p</strong> : "åker vidare"}
              </li>
            ))}
        </ul>
      )}

      {reveal && (
        <div className="reveal">
          <p className="answer-reveal">
            Vi var på väg till <strong>{r.correctAnswer}</strong>
          </p>
          {r.image && (
            <figure className="trip-photo">
              <img src={r.image.url} alt={r.correctAnswer ?? ""} loading="eager" referrerPolicy="no-referrer" />
              <figcaption>
                Foto: {r.image.credit},{" "}
                <a href={r.image.source} target="_blank" rel="noreferrer">
                  {r.image.license}
                </a>{" "}
                (Wikimedia Commons)
              </figcaption>
            </figure>
          )}
          <ul className="results">
            {view.teams.map((t) => {
              const a = r.answers[t.id];
              return (
                <li key={t.id} style={{ borderColor: t.color }}>
                  <span className="name">{t.name}</span>
                  {a ? (
                    <>
                      <span className="given">
                        "{a.text}" ({a.points} p)
                      </span>
                      {a.verdict === "correct" && <span className="ok">Rätt</span>}
                      {a.verdict === "wrong" && <span className="bad">Fel</span>}
                      {a.verdict === "pending" &&
                        (myTeam && myTeam !== t.id ? (
                          <span className="judge">
                            <button className="ok" onClick={() => send({ type: "judge", teamId: t.id, ok: true })}>
                              Godkänn
                            </button>
                            <button className="bad" onClick={() => send({ type: "judge", teamId: t.id, ok: false })}>
                              Underkänn
                            </button>
                          </span>
                        ) : (
                          <span className="muted">De andra lagen dömer…</span>
                        ))}
                    </>
                  ) : (
                    <span className="muted">Inget svar</span>
                  )}
                </li>
              );
            })}
          </ul>
          {Object.values(r.answers).some((a) => a.verdict === "pending") ? (
            <p className="hint">Appen var osäker på något svar. Ett annat lag avgör. Odömda svar räknas som fel.</p>
          ) : (
            <HostSkip ctx={ctx} />
          )}
        </div>
      )}
    </section>
  );
}
