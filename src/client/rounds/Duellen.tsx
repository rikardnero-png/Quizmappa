import type { DuelView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox } from "./common";

export function DuelView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const myTeam = me.teamId;
  const iDuel = !!myTeam && r.duelists[myTeam] === me.id;
  const lockedOut = !!myTeam && r.locked.includes(myTeam);
  const myShared = myTeam ? r.shared[myTeam] : undefined;
  const duelOver = r.duelWinner !== undefined;
  const name = (teamId: string) =>
    r.shared[teamId] ? ctx.slotName(teamId, r.shared[teamId].player - 1) : ctx.playerName(r.duelists[teamId]);
  const holder = (teamId: string) =>
    r.shared[teamId] ? ctx.slotName(teamId, r.shared[teamId].player - 1) : ctx.playerName(r.duelists[teamId]);

  if (r.step === "ready") {
    const iReady = !!myTeam && r.ready.includes(myTeam);
    return (
      <section>
        <h2 className="title">Duellen</h2>
        <p className="answer-reveal">
          Duell {r.duel + 1} av {r.duels}
        </p>
        <p className="question big-q">{view.teams.map((t) => name(t.id)).join(" mot ")}</p>
        <ul className="duel-handover">
          {view.teams.map((t) => (
            <li key={t.id} style={{ borderColor: t.color }}>
              <span>
                📱 {t.name}: <strong>{holder(t.id)}</strong> ska ha telefonen
              </span>
              <span>{r.ready.includes(t.id) ? "✓ redo" : "…"}</span>
            </li>
          ))}
        </ul>
        {iDuel && !iReady && (
          <>
            <p className="pass-phone">
              {myShared
                ? `Ge telefonen till ${ctx.slotName(myTeam!, myShared.player - 1)}. Tryck Redo när hen har den.`
                : "Det är du som duellerar nu! Tryck Redo när du är beredd."}
            </p>
            <button className="primary big" onClick={() => send({ type: "duelReady" })}>
              Jag är redo
            </button>
          </>
        )}
        {iDuel && iReady && <p className="locked">Redo! Väntar på motståndaren…</p>}
        {!iDuel && myTeam && (
          <p className="pass-phone">Du är inte med i den här duellen. {name(myTeam)} duellerar för ert lag.</p>
        )}
        {!(iDuel && !iReady) && <HostSkip ctx={ctx} label="Starta duellen" />}
      </section>
    );
  }

  return (
    <section>
      <h2 className="title">Duellen</h2>
      <p className="hint">
        Duell {r.duel + 1} av {r.duels} · fråga {(r.index % 5) + 1} av 5
      </p>
      <div className="duel-board" key={r.duel}>
        {view.teams.map((t) => (
          <div key={t.id} className={`duelist ${r.locked.includes(t.id) ? "locked" : ""}`} style={{ background: t.color }}>
            <span>{name(t.id)}</span>
            <strong>{r.hits[t.id] ?? 0}</strong>
            <small>vunna dueller: {r.wins[t.id] ?? 0}</small>
          </div>
        ))}
      </div>
      {r.step === "question" &&
        (iDuel ? (
          <p className="duel-me">
            🎯 {myShared ? `${ctx.slotName(myTeam!, myShared.player - 1)} duellerar och håller telefonen` : "Du duellerar nu!"}
          </p>
        ) : (
          <p className="duel-watch">👀 Du tittar bara. {myTeam ? `${name(myTeam)} svarar för ert lag.` : ""}</p>
        ))}
      {r.step !== "done" && (
        <>
          {r.step === "result" && (
            <p className={`feed ${r.winner ? "correct" : "wrong"}`}>
              {r.winner ? `${name(r.winner)} var snabbast!` : "Ingen svarade rätt."}
            </p>
          )}
          {r.step === "result" && duelOver && (
            <p className="answer-reveal">
              {r.duelWinner ? (
                <>
                  <strong>{name(r.duelWinner[0])}</strong> vinner duell {r.duel + 1} (+2)
                </>
              ) : (
                `Duell ${r.duel + 1} blev oavgjord.`
              )}
            </p>
          )}
          <p className="question">{r.question}</p>
          <AnswerBox key={r.index} active={iDuel && !lockedOut && r.step === "question"} label="Svara nu!">
            <div className="options">
              {r.options.map((o, i) => (
                <button
                  key={i}
                  className={`option ${r.correct === i ? "correct" : ""}`}
                  disabled={!iDuel || lockedOut || r.step !== "question"}
                  onClick={() => send({ type: "duelAnswer", option: i })}
                >
                  {o}
                </button>
              ))}
            </div>
          </AnswerBox>
          {r.step === "question" && lockedOut && <p className="feed wrong">Fel! Du får inte svara igen på den här frågan.</p>}
          {r.step === "result" && <HostSkip ctx={ctx} label={duelOver ? "Nästa duell" : "Nästa fråga"} />}
        </>
      )}
      {r.step === "done" && (
        <div className="reveal">
          <p className="answer-reveal">
            {r.duelWinner ? (
              <>
                <strong>{name(r.duelWinner[0])}</strong> vinner sista duellen!
              </>
            ) : (
              "Sista duellen blev oavgjord."
            )}
          </p>
          <ul className="results">
            {view.teams.map((t) => (
              <li key={t.id} style={{ borderColor: t.color }}>
                <span className="name">{t.name}</span>
                <span className="given">vann {r.wins[t.id] ?? 0} dueller</span>
                <strong>+{(r.wins[t.id] ?? 0) * 2}</strong>
              </li>
            ))}
          </ul>
          <HostSkip ctx={ctx} />
        </div>
      )}
    </section>
  );
}
