import type { GreedView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

export function GreedView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const potsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {r.pots[t.id] ?? 0}
          {r.placement && ` → +${r.placement[t.id] ?? 0} p`}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Girig</h2>
        <p className="answer-reveal">Potterna är räknade! 🤑</p>
        <p className="hint">Störst pott får 4 poäng, tvåan 2 och trean 1. Lika pott delar den högre placeringen, tom pott ger 0.</p>
        {potsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  return (
    <section>
      <h2 className="title">Girig</h2>
      <p className="hint">
        Runda {r.index + 1} av {r.total} · bara den som är ensam om sitt tal får det
      </p>

      {r.step === "talk" && (
        <>
          <div className="greed-numbers">
            {r.numbers.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
          <p className="pass-phone">🗣️ Prata, hota och bluffa högt! Snart låser alla lag i hemlighet.</p>
          <HostSkip ctx={ctx} label="Dags att låsa" />
        </>
      )}

      {r.step === "lock" && (
        <>
          {myTeam && r.myPick !== null ? (
            <p className="locked">Ni har låst {r.numbers[r.myPick]}. Väntar på de andra lagen…</p>
          ) : captain ? (
            <>
              <p className="hint">Välj ert tal. Ingen annan ser det förrän alla har låst.</p>
              <AnswerBox label="Lås ert tal">
                <div className="greed-numbers pick">
                  {r.numbers.map((n, i) => (
                    <button key={n} onClick={() => send({ type: "greedPick", option: i })}>
                      {n}
                    </button>
                  ))}
                </div>
              </AnswerBox>
            </>
          ) : (
            myTeam && <p className="locked">{ctx.captainName(myTeam)} låser lagets tal. Säg till vilket!</p>
          )}
          <ul className="status-list">
            {view.teams.map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}: {r.locked[t.id] ? "låst 🔒" : "väljer…"}
              </li>
            ))}
          </ul>
        </>
      )}

      {r.step === "result" && r.picks && r.gained && (
        <>
          <ul className="greed-result">
            {view.teams.map((t) => {
              const p = r.picks![t.id];
              const got = r.gained![t.id] ?? 0;
              return (
                <li key={t.id} className={got > 0 ? "ok" : "bad"}>
                  <TeamDot color={t.color} /> {t.name}
                  <strong>{p === null || p === undefined ? "–" : r.numbers[p]}</strong>
                  <span>{got > 0 ? `+${got}` : p === null || p === undefined ? "inget låst" : "krock!"}</span>
                </li>
              );
            })}
          </ul>
          {potsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa runda" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
