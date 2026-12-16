import type { RoundView } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerForm, TeamDot } from "./common";

type R = Extract<RoundView, { kind: "topp10" }>;

export function Topp10View({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const lastFeed = r.feed[r.feed.length - 1];
  const answeringTeam = r.step === "steal" ? r.stealTeamId! : r.activeTeamId;
  const myTurn = myTeam === answeringTeam;

  return (
    <section>
      <h2 className="title">Topp 10</h2>
      <p className="question">{r.question}</p>

      <div className="pot">
        {r.step === "steal" ? (
          <>
            <strong>{ctx.teamName(r.stealTeamId!)}</strong> kan ta över! Ett rätt svar ger {r.lostPot + 1} poäng.
          </>
        ) : r.step === "done" ? (
          <>Omgången är slut.</>
        ) : (
          <>
            <TeamDot color={ctx.teamColor(r.activeTeamId)} /> {ctx.teamName(r.activeTeamId)} · potten: <strong>{r.pot}</strong>
          </>
        )}
      </div>

      {lastFeed && r.step !== "done" && (
        <p className={`feed ${lastFeed.result}`}>
          {lastFeed.result === "correct" && <>"{lastFeed.text}" – rätt!</>}
          {lastFeed.result === "wrong" && <>"{lastFeed.text}" – fel! Potten är tom.</>}
          {lastFeed.result === "duplicate" && <>"{lastFeed.text}" är redan taget. Försök igen.</>}
          {lastFeed.result === "timeout" && <>Tiden tog slut. Potten är tom.</>}
        </p>
      )}

      {(r.step === "answer" || r.step === "steal") &&
        (myTurn && ctx.amCaptainOf(answeringTeam) ? (
          <AnswerForm button="Svara" onSubmit={(text) => send({ type: "topp10Answer", text })} />
        ) : myTurn ? (
          <p className="hint">Prata ihop er. {ctx.captainName(answeringTeam)} skriver in svaret.</p>
        ) : (
          <p className="hint">{ctx.teamName(answeringTeam)} svarar…</p>
        ))}

      {r.step === "decide" &&
        (ctx.amCaptainOf(r.activeTeamId) ? (
          <div className="choice">
            <button className="primary" onClick={() => send({ type: "topp10Decide", cont: true })}>
              Chansa vidare
            </button>
            <button className="secondary" onClick={() => send({ type: "topp10Decide", cont: false })}>
              Stanna och ta {r.pot} p
            </button>
          </div>
        ) : (
          <p className="hint">{ctx.teamName(r.activeTeamId)} funderar: chansa vidare eller stanna?</p>
        ))}

      <ol className="slots">
        {r.slots.map((s, i) => (
          <li
            key={i}
            className={s ? (s.teamId ? "found" : "missed") : ""}
            style={s?.teamId ? { borderColor: ctx.teamColor(s.teamId) } : undefined}
          >
            <span className="n">{i + 1}</span>
            {s ? s.text : ""}
          </li>
        ))}
      </ol>

      {r.step === "done" && (
        <div className="reveal">
          <ul className="results">
            {view.teams.map((t) => (
              <li key={t.id} style={{ borderColor: t.color }}>
                <span className="name">{t.name}</span>
                <strong>+{r.deltas[t.id] ?? 0}</strong>
              </li>
            ))}
          </ul>
          <HostSkip ctx={ctx} />
        </div>
      )}
    </section>
  );
}
