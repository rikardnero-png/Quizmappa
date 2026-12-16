import type { DuelView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";

export function DuelView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const myTeam = me.teamId;
  const iDuel = !!myTeam && r.duelists[myTeam] === me.id;
  const lockedOut = !!myTeam && r.locked.includes(myTeam);

  return (
    <section>
      <h2 className="title">Duellen</h2>
      <div className="duel-board">
        {view.teams.map((t) => (
          <div key={t.id} className={`duelist ${r.locked.includes(t.id) ? "locked" : ""}`} style={{ background: t.color }}>
            <span>{ctx.playerName(r.duelists[t.id])}</span>
            <strong>{r.wins[t.id]}</strong>
          </div>
        ))}
      </div>
      {r.step !== "done" && (
        <>
          <p className="hint">
            Fråga {r.index + 1} av {r.total} · snabbast rätt vinner
          </p>
          <p className="question">{r.question}</p>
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
          {r.step === "question" && !iDuel && <p className="hint">Bara duellanterna svarar. Håll tyst!</p>}
          {r.step === "question" && lockedOut && <p className="feed wrong">Fel! Du får inte svara igen på den här frågan.</p>}
          {r.step === "result" && (
            <p className={`feed ${r.winner ? "correct" : "wrong"}`}>
              {r.winner ? `${ctx.playerName(r.duelists[r.winner])} var snabbast!` : "Ingen svarade rätt."}
            </p>
          )}
          {r.step === "result" && <HostSkip ctx={ctx} label="Nästa fråga" />}
        </>
      )}
      {r.step === "done" && (
        <div className="reveal">
          <p className="answer-reveal">
            {(() => {
              const best = Math.max(...Object.values(r.wins));
              const winners = Object.keys(r.wins).filter((id) => r.wins[id] === best && best > 0);
              if (!winners.length) return "Ingen vann duellen.";
              return (
                <>
                  Duellen vanns av <strong>{winners.map((id) => ctx.playerName(r.duelists[id])).join(" och ")}</strong> (+3)
                </>
              );
            })()}
          </p>
          <HostSkip ctx={ctx} />
        </div>
      )}
    </section>
  );
}
