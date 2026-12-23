import type { PingView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerForm, TeamDot } from "./common";

const REASON = { time: "tiden tog slut", repeat: "svaret var redan sagt", wrong: "svaret underkändes" };

export function PingView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const lastOut = r.out[r.out.length - 1];

  return (
    <section>
      <h2 className="title">Ping-pong</h2>
      <p className="question">{r.topic}</p>
      <p className="hint">Inga upprepningar! {r.validCount} svar hittills.</p>

      {r.step !== "done" && (
        <ul className="ping-clocks">
          {view.teams.map((t) => {
            const out = r.out.some((o) => o.teamId === t.id);
            const running = r.step === "answer" && r.turnTeamId === t.id;
            return (
              <li key={t.id} className={out ? "out" : running ? "running" : ""} style={{ borderColor: t.color }}>
                <span>{t.name}</span>
                <strong>{out ? "Ute" : running ? "Klockan går" : `${r.clock[t.id]} s kvar`}</strong>
              </li>
            );
          })}
        </ul>
      )}

      {lastOut && r.step !== "done" && (
        <p className="feed wrong">
          {ctx.teamName(lastOut.teamId)} är ute: {REASON[lastOut.reason]}.
        </p>
      )}

      {r.step === "answer" && (
        <>
          <div className="pot">
            <TeamDot color={ctx.teamColor(r.turnTeamId)} /> <strong>{ctx.teamName(r.turnTeamId)}</strong> svarar
          </div>
          {ctx.amCaptainOf(r.turnTeamId) ? (
            <AnswerBox label="Er tur! Skriv ert svar">
              <AnswerForm button="Svara" onSubmit={(text) => send({ type: "pingAnswer", text })} />
            </AnswerBox>
          ) : myTeam === r.turnTeamId ? (
            <p className="hint">Er tur! {ctx.captainName(r.turnTeamId)} skriver in svaret.</p>
          ) : null}
        </>
      )}

      {r.step === "judge" && r.pending && (
        <div className="locked">
          <p>
            {ctx.teamName(r.pending.teamId)} svarade <strong>"{r.pending.text}"</strong>. Appen känner inte igen det.
          </p>
          {ctx.amCaptainOf(r.pending.judgeTeamId) ? (
            <AnswerBox label="Er tur att döma">
              <div className="choice">
                <button className="ok" onClick={() => send({ type: "pingJudge", ok: true })}>
                  Godkänn
                </button>
                <button className="bad" onClick={() => send({ type: "pingJudge", ok: false })}>
                  Underkänn
                </button>
              </div>
            </AnswerBox>
          ) : (
            <p className="hint">{ctx.teamName(r.pending.judgeTeamId)} dömer. Odömt svar godkänns.</p>
          )}
        </div>
      )}

      {r.step === "done" && (
        <div className="reveal">
          <p className="answer-reveal">
            {r.winner ? (
              <>
                <strong>{ctx.teamName(r.winner)}</strong> vinner!{" "}
                {view.teams
                  .filter((t) => r.points?.[t.id])
                  .sort((a, b) => (r.points![b.id] ?? 0) - (r.points![a.id] ?? 0))
                  .map((t) => `${t.name} +${r.points![t.id]}`)
                  .join(" · ")}
              </>
            ) : (
              "Ingen vinnare."
            )}
          </p>
          <HostSkip ctx={ctx} />
        </div>
      )}

      <ul className="said">
        {[...r.said].reverse().map((x, i) => (
          <li key={i} style={{ borderColor: ctx.teamColor(x.teamId) }}>
            {x.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
