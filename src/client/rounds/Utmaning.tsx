import { useEffect, useState } from "react";
import type { ChallengeView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { TeamDot } from "./common";

export function ChallengeView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const c = r.challenge;
  const host = view.players.find((p) => p.id === view.hostId);
  const canStart = view.me!.isHost || !host?.connected;
  const pointsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {r.points[t.id] ?? 0}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Utmaning</h2>
        <p className="answer-reveal">Utmaningarna är klara! 🏆</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  return (
    <section>
      <h2 className="title">Utmaning</h2>
      <p className="hint">
        Utmaning {r.index + 1} av {r.total}
      </p>
      <div className="challenge-card" key={r.index}>
        <span className="challenge-kind">{c.kind === "timer" ? `⏱️ Appen mäter · mål ${c.seconds} s` : "🗳️ Lagen röstar på vinnaren"}</span>
        <strong>{c.title}</strong>
        <p>{c.text}</p>
      </div>

      {r.step === "ready" && (
        <>
          <p className="lead">Varje lag väljer en duellant{c.kind === "timer" ? " som tar lagets telefon" : ""}.</p>
          {canStart ? (
            <button className="primary big" onClick={() => send({ type: "challengeStart" })}>
              Alla redo – starta!
            </button>
          ) : (
            <p className="hint">Väntar på att {host?.name ?? "värden"} startar…</p>
          )}
        </>
      )}

      {r.step === "go" && c.kind === "timer" && (
        <>
          {captain && myTeam && !r.stopped[myTeam] ? (
            <button className="buzzer stop" onClick={() => send({ type: "challengeStop" })}>
              Stopp!
            </button>
          ) : (
            <p className="locked">{myTeam && r.stopped[myTeam] ? "Stoppat! Väntar på de andra…" : "Duellanten trycker Stopp."}</p>
          )}
          <p className="hint">Klockan syns inte. Räkna i huvudet!</p>
          <ul className="status-list">
            {view.teams.map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}: {r.stopped[t.id] ? "stoppat" : "räknar…"}
              </li>
            ))}
          </ul>
          {view.me?.isHost && <HostSkip ctx={ctx} label="Avsluta och visa resultatet" />}
        </>
      )}

      {r.step === "go" && c.kind === "vote" && (
        <>
          {c.seconds ? <Stopwatch startedAt={r.startedAt} limit={c.seconds} /> : null}
          <HostSkip ctx={ctx} label="Klart – dags att rösta" />
        </>
      )}

      {r.step === "vote" && (
        <>
          {captain && myTeam && !r.voted.includes(myTeam) ? (
            <>
              <p className="lead">Vem vann?</p>
              <div className="options">
                {view.teams
                  .filter((t) => t.id !== myTeam)
                  .map((t) => (
                    <button key={t.id} className="option" style={{ borderColor: t.color }} onClick={() => send({ type: "challengeVote", teamId: t.id })}>
                      <TeamDot color={t.color} /> {t.name}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <p className="locked">{myTeam && r.voted.includes(myTeam) ? "Röstat! Väntar på de andra…" : "Kaptenerna röstar."}</p>
          )}
        </>
      )}

      {r.step === "result" && (
        <>
          {r.times && (
            <ul className="results">
              {view.teams
                .map((t) => ({ t, s: r.times![t.id] }))
                .sort((a, b) => Math.abs((a.s ?? 1e9) - (c.seconds ?? 0)) - Math.abs((b.s ?? 1e9) - (c.seconds ?? 0)))
                .map(({ t, s }) => (
                  <li key={t.id} style={{ borderColor: t.color }} className={r.winners.includes(t.id) ? "correct" : ""}>
                    <span className="name">{t.name}</span>
                    <strong>{s === null ? "stoppade inte" : `${s.toFixed(1).replace(".", ",")} s`}</strong>
                    {s !== null && (
                      <span className="given">{(s - (c.seconds ?? 0) >= 0 ? "+" : "−") + Math.abs(s - (c.seconds ?? 0)).toFixed(1).replace(".", ",")} s</span>
                    )}
                  </li>
                ))}
            </ul>
          )}
          <p className={`feed ${r.winners.length ? "correct" : "timeout"}`}>
            {r.winners.length ? `${r.winners.map(ctx.teamName).join(" och ")} vinner utmaningen! +1` : "Ingen vinnare den här gången."}
          </p>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa utmaning" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}

/** Synlig klocka för röstutmaningar (t.ex. 30 sekunder knäböj). */
function Stopwatch({ startedAt, limit }: { startedAt: number | null; limit?: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  if (!startedAt) return null;
  const sec = Math.max(0, (now - startedAt) / 1000);
  const shown = limit ? Math.max(0, limit - sec) : sec;
  return <div className="stopwatch">{limit ? `${Math.ceil(shown)} s kvar` : `${Math.floor(shown)} s`}</div>;
}
