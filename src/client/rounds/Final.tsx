import { useState } from "react";
import { Confetti } from "../effects";
import { HostSkip, type Ctx } from "../GameScreen";
import { TeamDot } from "./common";

export function FinalView({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const f = view.final!;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const myScore = Math.max(0, view.teams.find((t) => t.id === myTeam)?.score ?? 0);
  const [bet, setBet] = useState(0);
  const mine = myTeam ? f.teams[myTeam] : undefined;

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
          ) : (
            <p className="hint">{myTeam && ctx.captainName(myTeam)} satsar för laget.</p>
          )}
        </>
      )}

      {f.step !== "bet" && (
        <>
          <p className="question">{f.question}</p>
          <div className="options">
            {f.options!.map((o, i) => {
              const picked = mine?.answer === i;
              const correct = f.correct === i;
              return (
                <button
                  key={i}
                  className={`option ${picked ? "picked" : ""} ${f.step === "reveal" && correct ? "correct" : ""}`}
                  disabled={f.step !== "question" || !captain || mine?.hasAnswered}
                  onClick={() => send({ type: "finalAnswer", option: i })}
                >
                  {o}
                </button>
              );
            })}
          </div>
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
        ) : (
          <p className="hint">{inIt ? `${ctx.captainName(myTeam!)} svarar för laget.` : "De lag som delar ledningen svarar."}</p>
        ))}
      {tb.step === "reveal" && (
        <>
          <p className="answer-reveal">
            Rätt svar: <strong>
              {tb.answer} {tb.unit}
            </strong>
          </p>
          <ul className="status-list">
            {tb.teamIds.map((id) => (
              <li key={id}>
                <TeamDot color={ctx.teamColor(id)} /> {ctx.teamName(id)}: {tb.answers[id].value ?? "inget svar"}
                {view.winners?.includes(id) && " – närmast!"}
              </li>
            ))}
          </ul>
          <HostSkip ctx={ctx} />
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
