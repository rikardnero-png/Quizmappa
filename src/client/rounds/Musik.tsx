import type { MusicView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { TeamDot } from "./common";

export function MusicView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const pointsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {(r.points[t.id] ?? 0) > 0 ? "+" : ""}
          {r.points[t.id] ?? 0}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Musik</h2>
        <p className="answer-reveal">Musikomgången är slut!</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  const header = (
    <>
      <h2 className="title">Musik</h2>
      <p className="hint">
        {r.part === "buzz" ? "Vilken poplåt?" : "Vem sjunger?"} · {r.index + 1} av {r.total}
      </p>
      <blockquote className={`lyric ${r.part === "buzz" ? "emoji" : ""}`} key={`${r.part}-${r.index}`}>
        {r.part === "word" && <span className="note">♪ </span>}
        {r.part === "buzz" ? (
          <>
            {r.line.replace(/\s*\(\d{4}\)$/, "")}
            <small className="year-tag">{r.line.match(/\((\d{4})\)$/)?.[1]}</small>
          </>
        ) : (
          r.line
        )}
      </blockquote>
    </>
  );

  if (r.part === "buzz") {
    const buzzTeam = r.buzz?.teamId;
    const iJudge = !!myTeam && captain && r.judges.includes(myTeam) && !r.voted.includes(myTeam);
    return (
      <section>
        {header}
        {r.step === "listen" && (
          <>
            {myTeam ? (
              <button className="buzzer" onClick={() => send({ type: "musicBuzz" })}>
                Jag vet!
              </button>
            ) : null}
            <p className="hint">Den som trycker först har 10 sekunder på sig att säga låt och artist högt.</p>
          </>
        )}
        {r.buzz && (
          <p className="feed duplicate">
            <TeamDot color={ctx.teamColor(buzzTeam!)} /> {ctx.playerName(r.buzz.playerId)} ({ctx.teamName(buzzTeam!)}) tryckte först!
          </p>
        )}
        {r.step === "answer" && (
          <p className="say-now">{myTeam === buzzTeam ? "Säg låt och artist högt nu!" : "Lyssna! Rätt svar visas om en stund."}</p>
        )}
        {r.answer && (
          <div className="event-card music-answer">
            <span className="muted">Rätt svar</span>
            <strong>{r.answer.song}</strong>
            <span className="muted">{r.answer.by}</span>
          </div>
        )}
        {r.step === "judge" &&
          (iJudge ? (
            <>
              <p className="lead">Sa {ctx.teamName(buzzTeam!)} rätt låt?</p>
              <div className="choice">
                <button className="ok" onClick={() => send({ type: "musicJudge", ok: true })}>
                  Rätt
                </button>
                <button className="bad" onClick={() => send({ type: "musicJudge", ok: false })}>
                  Fel
                </button>
              </div>
            </>
          ) : (
            <p className="hint">
              {myTeam === buzzTeam ? "De andra lagen dömer ert svar…" : "Väntar på att lagen dömer…"}
            </p>
          ))}
        {r.step === "result" && (
          <>
            <p className={`feed ${r.verdict === null ? "timeout" : r.verdict ? "correct" : "wrong"}`}>
              {r.verdict === null
                ? "Ingen kände igen den."
                : r.verdict
                  ? `Rätt! ${ctx.teamName(buzzTeam!)} får +1`
                  : `Fel! ${ctx.teamName(buzzTeam!)} får −1`}
            </p>
            {pointsRow}
            <HostSkip ctx={ctx} label="Nästa textrad" />
          </>
        )}
      </section>
    );
  }

  const answered = myTeam ? r.answered[myTeam] : false;
  return (
    <section>
      {header}
      <div className="options five">
        {r.options!.map((o, i) => {
          const picked = r.myWord === i;
          const right = r.correct === i;
          return (
            <button
              key={i}
              className={`option ${picked ? "picked" : ""} ${right ? "correct" : ""}`}
              disabled={!captain || answered || r.step !== "word"}
              onClick={() => send({ type: "musicWord", option: i })}
            >
              {o}
              {r.wordAnswers &&
                view.teams
                  .filter((t) => r.wordAnswers![t.id] === i)
                  .map((t) => <TeamDot key={t.id} color={t.color} />)}
            </button>
          );
        })}
      </div>
      {r.step === "word" && !captain && myTeam && <p className="hint">Prata ihop er. {ctx.captainName(myTeam)} trycker.</p>}
      {r.step === "word" && answered && <p className="hint">Svarat. Väntar på de andra lagen…</p>}
      {r.step === "wordResult" && (
        <>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa textrad" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
