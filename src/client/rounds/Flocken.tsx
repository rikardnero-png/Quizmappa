import type { FlockView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

export function FlockView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const prog = myTeam ? r.progress[myTeam] : undefined;
  const sharing = !!prog && prog.needed > view.players.filter((p) => p.teamId === myTeam).length;
  const done = r.step === "done";
  const pointsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {(done ? r.finalPoints : r.points)[t.id] ?? 0}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Flocken</h2>
        <p className="answer-reveal">Flocken är slut! 🐑</p>
        {pointsRow}
        {r.scaledTo && (
          <p className="hint">
            Lagen är olika stora, så poängen är omräknade som om alla lag hade {r.scaledTo} spelare. Svar i flocken:{" "}
            {view.teams.map((t) => `${t.name} ${r.points[t.id] ?? 0}`).join(", ")}.
          </p>
        )}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  return (
    <section>
      <h2 className="title">Flocken</h2>
      <p className="hint">
        Fråga {r.index + 1} av {r.total} · tänk som flest!
      </p>
      <p className="question big-q" key={r.index}>
        {r.question}
      </p>

      {r.step === "answer" && myTeam && (
        <>
          {sharing && !r.iAnswered && (
            <p className="pass-phone">
              📱 {ctx.slotName(myTeam!, prog!.given)} svarar ({prog!.given + 1} av {prog!.needed} i laget). Ingen annan får titta!
            </p>
          )}
          {r.iAnswered ? (
            <p className="locked">Klart! Väntar på de andra…</p>
          ) : (
            <AnswerBox key={sharing ? `${r.index}-${prog!.given}` : r.index} label={sharing ? `${ctx.slotName(myTeam, prog!.given)}, svara nu!` : "Svara nu!"}>
              <div className="options five">
                {r.options.map((o, i) => (
                  <button key={i} className="option" onClick={() => send({ type: "flockAnswer", option: i })}>
                    {o}
                  </button>
                ))}
              </div>
            </AnswerBox>
          )}
          {sharing && !r.iAnswered && prog!.given > 0 && (
            <p className="hint">Svaret är sparat. Skicka telefonen vidare till nästa i laget.</p>
          )}
          <ul className="status-list">
            {view.teams.map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}: {r.progress[t.id].given} av {r.progress[t.id].needed} har svarat
              </li>
            ))}
          </ul>
        </>
      )}

      {r.step === "result" && r.result && (
        <>
          <ul className="flock-bars">
            {r.options.map((o, i) => {
              const total = view.teams.reduce((sum, t) => sum + (r.result!.counts[t.id]?.[i] ?? 0), 0);
              const max = Math.max(1, ...r.options.map((_, j) => view.teams.reduce((sum, t) => sum + (r.result!.counts[t.id]?.[j] ?? 0), 0)));
              const isFlock = r.result!.flock.includes(i);
              return (
                <li key={i} className={isFlock ? "flock" : ""}>
                  <span className="label">
                    {isFlock && "🐑 "}
                    {o}
                  </span>
                  <span className="bar">
                    {view.teams.map((t) =>
                      (r.result!.voters?.[t.id] ?? [])
                        .filter((v) => v.option === i)
                        .map((v, k) => (
                          <i key={`${t.id}-${k}`} style={{ background: t.color, width: `${100 / max}%` }} title={v.name}>
                            {v.name.slice(0, 2)}
                          </i>
                        )),
                    )}
                  </span>
                  <strong>{total}</strong>
                </li>
              );
            })}
          </ul>
          <p className={`feed ${r.result.flock.length ? "correct" : "timeout"}`}>
            {r.result.flock.length
              ? view.teams
                  .filter((t) => (r.result!.gained[t.id] ?? 0) > 0)
                  .map((t) => `${t.name} +${r.result!.gained[t.id]}`)
                  .join(" · ") || "Ingen poäng"
              : "Ingen flock den här gången, alla svarade olika!"}
          </p>
          {pointsRow}
          {r.scaledTo && <p className="hint">Lagen är olika stora. Poängen räknas om efter sista frågan.</p>}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa fråga" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
