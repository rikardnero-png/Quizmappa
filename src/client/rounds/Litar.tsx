import { useState } from "react";
import type { TrustView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

export function TrustView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const myTeam = me.teamId;
  const t = myTeam ? r.teams[myTeam] : undefined;
  const iAnswer = t?.answererId === me.id;
  const iGuess = !!t && !t.solo && !iAnswer && ctx.amCaptainOf(myTeam!);
  const [phoneWithAnswerer, setPhoneWithAnswerer] = useState(false);

  if (r.step === "reveal") {
    return (
      <section>
        <h2 className="title">Litar ni på mig?</h2>
        <p className="hint">
          Fråga {r.index + 1} av {r.total}
        </p>
        <ul className="results">
          {view.teams.map((team) => {
            const x = r.teams[team.id];
            const right = x.answer === x.correct;
            return (
              <li key={team.id} style={{ borderColor: team.color }}>
                <span className="name">{team.name}</span>
                <strong>+{x.points}</strong>
                <span className="given full">{x.question}</span>
                <span className="given full">
                  {x.shared ? "Svararen" : ctx.playerName(x.answererId)} svarade{" "}
                  <strong>{x.answer === null || x.answer === undefined ? "inget" : x.options![x.answer]}</strong>{" "}
                  {right ? <span className="ok">rätt</span> : <span className="bad">fel</span>}
                  {!right && <> (rätt: {x.options![x.correct!]})</>}
                </span>
                {!x.solo && (
                  <span className="given full">
                    Laget trodde: {x.guess === "right" ? "rätt" : x.guess === "wrong" ? "fel" : "ingen gissning"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="near-wins">
          {view.teams.map((team) => (
            <span key={team.id} style={{ background: team.color }}>
              {team.name}: {r.points[team.id] ?? 0}
            </span>
          ))}
        </div>
        <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa fråga" : "Fortsätt"} />
      </section>
    );
  }

  if (t?.shared && iAnswer) {
    return (
      <section>
        <h2 className="title">Litar ni på mig?</h2>
        <p className="hint">
          Fråga {r.index + 1} av {r.total}
        </p>
        {!t.hasAnswered && !phoneWithAnswerer && (
          <div className="pass-phone">
            <p className="lead">📱 Välj vem i laget som ska svara och ge telefonen till hen. Ni andra tittar bort!</p>
            <button className="primary" onClick={() => setPhoneWithAnswerer(true)}>
              Jag har telefonen: visa frågan
            </button>
          </div>
        )}
        {!t.hasAnswered && phoneWithAnswerer && (
          <>
            <p className="lead">Svara i hemlighet. Bluffa gärna med minen!</p>
            <p className="question">{t.question}</p>
            <AnswerBox label="Svara nu!">
              <div className="options">
                {t.options!.map((o, i) => (
                  <button key={i} className="option" onClick={() => send({ type: "trustAnswer", option: i })}>
                    {o}
                  </button>
                ))}
              </div>
            </AnswerBox>
          </>
        )}
        {t.hasAnswered && (
          <>
            <p className="lead">📱 Svarat! Ge tillbaka telefonen till laget.</p>
            <p className="question">{t.question}</p>
            <ul className="status-list">
              {t.options!.map((o, i) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
            <div className="trust-guess">
              <p className="hint">
                Laget gissar: svarade hen rätt eller fel? Rätt gissning ger 2 poäng, och 1 bonuspoäng om svaret var rätt och ni
                litade på det.
              </p>
              {t.hasGuessed ? (
                <p className="locked">Ni tror att svaret är {t.guess === "right" ? "rätt" : "fel"}.</p>
              ) : (
                <AnswerBox label="Gissa nu!">
                  <div className="choice">
                    <button className="ok" onClick={() => send({ type: "trustGuess", guess: "right" })}>
                      Vi litar på det: rätt
                    </button>
                    <button className="bad" onClick={() => send({ type: "trustGuess", guess: "wrong" })}>
                      Det blir fel
                    </button>
                  </div>
                </AnswerBox>
              )}
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section>
      <h2 className="title">Litar ni på mig?</h2>
      <p className="hint">
        Fråga {r.index + 1} av {r.total}
      </p>
      {t && (
        <>
          <p className="lead">
            {iAnswer ? (
              t.solo ? (
                "Du spelar ensam: svara rätt för 2 poäng."
              ) : (
                <>Du svarar i hemlighet. Bluffa gärna med minen!</>
              )
            ) : (
              <>
                <strong>{ctx.playerName(t.answererId)}</strong> svarar i hemlighet. Svarar hen rätt eller fel?
              </>
            )}
          </p>
          <p className="question">{t.question}</p>
          <AnswerBox active={iAnswer && !t.hasAnswered} label="Svara nu!">
            <div className="options">
              {t.options!.map((o, i) => (
                <button
                  key={i}
                  className={`option ${iAnswer && t.answer === i ? "picked" : ""}`}
                  disabled={!iAnswer || t.hasAnswered}
                  onClick={() => send({ type: "trustAnswer", option: i })}
                >
                  {o}
                </button>
              ))}
            </div>
          </AnswerBox>
          {iAnswer && t.hasAnswered && <p className="locked">Svarat. Håll pokerfejset!</p>}
          {!t.solo && !iAnswer && (
            <div className="trust-guess">
              {iGuess ? (
                t.hasGuessed ? (
                  <p className="locked">Ni tror att svaret är {t.guess === "right" ? "rätt" : "fel"}.</p>
                ) : (
                  <AnswerBox label="Gissa nu!">
                    <div className="choice">
                      <button className="ok" onClick={() => send({ type: "trustGuess", guess: "right" })}>
                        Vi litar på det: rätt
                      </button>
                      <button className="bad" onClick={() => send({ type: "trustGuess", guess: "wrong" })}>
                        Det blir fel
                      </button>
                    </div>
                  </AnswerBox>
                )
              ) : (
                <p className="hint">{ctx.captainName(myTeam!)} skickar in lagets gissning.</p>
              )}
              <p className="hint">
                Rätt gissning ger 2 poäng. Svarar {ctx.playerName(t.answererId)} rätt och ni litade på det: 1 bonuspoäng.
              </p>
            </div>
          )}
        </>
      )}
      <ul className="status-list">
        {view.teams
          .filter((x) => x.id !== myTeam)
          .map((x) => {
            const o = r.teams[x.id];
            return (
              <li key={x.id}>
                <TeamDot color={x.color} /> {x.name}: {o.hasAnswered ? "har svarat" : "svarar…"}
                {!o.solo && (o.hasGuessed ? ", har gissat" : ", gissar…")}
              </li>
            );
          })}
      </ul>
    </section>
  );
}
