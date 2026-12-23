import type { RoundView } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerForm, TeamDot } from "./common";

type R = Extract<RoundView, { kind: "topp10" }>;

const STATUS: Record<string, string> = {
  active: "med",
  stopped: "stannade",
  busted: "ute",
};

export function Topp10View({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const lastFeed = r.feed[r.feed.length - 1];
  const turn = r.turnTeamId;
  const myTurn = myTeam === turn;
  const captain = myTurn && ctx.amCaptainOf(turn);
  const turnPot = r.teams[turn]?.pot ?? 0;

  return (
    <section>
      <h2 className="title">Topp 10</h2>
      <p className="question">{r.question}</p>

      {lastFeed && r.step !== "done" && (
        <p className={`feed ${lastFeed.result}`}>
          {ctx.teamName(lastFeed.teamId)}:{" "}
          {lastFeed.result === "correct" && <>"{lastFeed.text}" – rätt!</>}
          {lastFeed.result === "wrong" && (
            <>"{lastFeed.text}" – fel! Potten är tom och laget är ute.</>
          )}
          {lastFeed.result === "duplicate" && (
            <>"{lastFeed.text}" är redan taget. Försök igen.</>
          )}
          {lastFeed.result === "timeout" && (
            <>tiden tog slut. Potten är tom och laget är ute.</>
          )}
        </p>
      )}

      {r.step !== "done" && (
        <div className="pot">
          <TeamDot color={ctx.teamColor(turn)} />{" "}
          <strong>{ctx.teamName(turn)}</strong>{" "}
          {r.step === "decide" ? "väljer" : "svarar"} · potten:{" "}
          <strong>{turnPot}</strong>
        </div>
      )}

      {r.step === "answer" &&
        (captain ? (
          <AnswerBox label="Er tur! Skriv ert svar">
            <AnswerForm
              button="Svara"
              onSubmit={(text) => send({ type: "topp10Answer", text })}
            />
          </AnswerBox>
        ) : myTurn ? (
          <p className="hint">
            Er tur! Prata ihop er. {ctx.captainName(turn)} skriver in svaret.
          </p>
        ) : (
          <p className="hint">{ctx.teamName(turn)} svarar…</p>
        ))}

      {r.step === "decide" &&
        (captain ? (
          <AnswerBox label="Er tur! Välj">
            <p className="lead">
              Ni har {turnPot} p i potten. Vågar ni gissa ett svar till?
              Fel svar tömmer potten.
            </p>
            <div className="choice">
              <button
                className="primary"
                onClick={() => send({ type: "topp10Decide", cont: true })}
              >
                Chansa vidare
              </button>
              <button
                className="secondary"
                onClick={() => send({ type: "topp10Decide", cont: false })}
              >
                Stanna och ta {turnPot} p
              </button>
            </div>
          </AnswerBox>
        ) : (
          <p className="hint">
            {ctx.teamName(turn)} väljer: chansa vidare eller stanna?
          </p>
        ))}

      <ul className="status-list">
        {view.teams.map((t) => {
          const x = r.teams[t.id];
          if (!x) return null;
          return (
            <li key={t.id}>
              <TeamDot color={t.color} /> {t.name}: {x.pot} p i potten (
              {STATUS[x.status]})
            </li>
          );
        })}
      </ul>

      <ol className="slots">
        {r.slots.map((s, i) => (
          <li
            key={i}
            className={s ? (s.teamId ? "found" : "missed") : ""}
            style={
              s?.teamId ? { borderColor: ctx.teamColor(s.teamId) } : undefined
            }
          >
            <span className="n">{i + 1}</span>
            {s ? s.text : ""}
          </li>
        ))}
      </ol>

      {r.step === "done" && (
        <div className="reveal">
          <ul className="results">
            {view.teams.map((t) => {
              const x = r.teams[t.id];
              return (
                <li key={t.id} style={{ borderColor: t.color }}>
                  <span className="name">{t.name}</span>
                  <strong>+{x?.status === "stopped" ? x.pot : 0}</strong>
                </li>
              );
            })}
          </ul>
          <HostSkip ctx={ctx} />
        </div>
      )}
    </section>
  );
}
