import type { BrainView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

export function BrainView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);

  if (r.step === "reveal") {
    const total = (teamId: string) =>
      r.summary!.reduce((sum, q) => {
        const a = q.answers[teamId];
        if (a === null || a === undefined) return sum;
        return sum + (a === q.correct ? (q.fast.includes(teamId) ? 2 : 1) : -1);
      }, 0);
    return (
      <section>
        <h2 className="title">Hjärnsläppet</h2>
        <ol className="brain-summary">
          {r.summary!.map((q, i) => (
            <li key={i}>
              <strong>{q.question}</strong>
              <span className="muted"> Rätt: {q.options[q.correct]}</span>
              <div className="brain-teams">
                {view.teams.map((t) => {
                  const a = q.answers[t.id];
                  const fast = q.fast.includes(t.id);
                  const mark = a === null || a === undefined ? "–" : a === q.correct ? (fast ? "⚡+2" : "+1") : "−1";
                  return (
                    <span key={t.id} className={`chip ${a === q.correct ? "plus" : mark === "−1" ? "minus" : ""}`}>
                      <TeamDot color={t.color} /> {mark}
                    </span>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>
        <ul className="results">
          {view.teams.map((t) => (
            <li key={t.id} style={{ borderColor: t.color }}>
              <span className="name">{t.name}</span>
              <strong>
                {total(t.id) > 0 ? "+" : ""}
                {total(t.id)}
              </strong>
            </li>
          ))}
        </ul>
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  const answered = myTeam ? r.answered[myTeam] : false;
  return (
    <section>
      <h2 className="title">Hjärnsläppet</h2>
      <p className="hint">
        Fråga {r.index + 1} av {r.total} · rätt +1, fel −1
      </p>
      {!answered && (
        <div className="fast-bonus" key={r.index}>
          <div className="fast-bonus-bar" />
          <span>⚡ Svara rätt inom 5 sekunder: +1 bonus</span>
        </div>
      )}
      <p className="question big-q">{r.current!.question}</p>
      <AnswerBox key={r.index} active={captain && !answered} label="Svara nu!">
        <div className="options two">
          {r.current!.options.map((o, i) => (
            <button
              key={i}
              className={`option ${r.myAnswer === i ? "picked" : ""}`}
              disabled={!captain || answered}
              onClick={() => send({ type: "brainAnswer", option: i })}
            >
              {o}
            </button>
          ))}
        </div>
      </AnswerBox>
      {!captain && !answered && <p className="hint">Ropa svaret! {myTeam && ctx.captainName(myTeam)} trycker.</p>}
      {answered && <p className="hint">Svarat. Nästa fråga kommer när alla svarat…</p>}
      <ul className="status-list">
        {view.teams
          .filter((t) => t.id !== myTeam)
          .map((t) => (
            <li key={t.id}>
              <TeamDot color={t.color} /> {t.name}: {r.answered[t.id] ? "har svarat" : "funderar…"}
            </li>
          ))}
      </ul>
    </section>
  );
}
