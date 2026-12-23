import type { MusicView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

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

  const isLyric = r.part === "lyric";
  const header = (
    <>
      <h2 className="title">Musik</h2>
      <p className="hint">
        {isLyric ? (r.own ? "Vilken låt kommer textraden från?" : "Vilken låt handlar om det här?") : "Vilken låt?"} · del{" "}
        {isLyric ? 2 : 1} · {r.index + 1} av {r.total}
      </p>
      <blockquote className={`lyric ${isLyric ? "" : "emoji"}`} key={`${r.part}-${r.index}`}>
        {isLyric ? (
          <>
            <span className="note">♪ </span>
            {r.own ? `”${r.line}”` : r.line}
          </>
        ) : (
          <>
            {r.line.replace(/\s*\(\d{4}\)$/, "")}
            <small className="year-tag">{r.line.match(/\((\d{4})\)$/)?.[1]}</small>
          </>
        )}
      </blockquote>
    </>
  );

    const buzzTeam = r.buzz?.teamId;
    const iJudge = !!myTeam && captain && r.judges.includes(myTeam) && !r.voted.includes(myTeam);
    return (
      <section>
        {header}
        {r.step === "listen" && (
          <>
            {myTeam ? (
              <AnswerBox key={`${r.part}-${r.index}`} label="Tryck när ni vet">
                <button className="buzzer" onClick={() => send({ type: "musicBuzz" })}>
                  Jag vet!
                </button>
              </AnswerBox>
            ) : null}
            <p className="hint">Den som trycker först har 10 sekunder på sig att säga låt och artist högt. De andra lagen dömer.</p>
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
              <AnswerBox label="Er tur att döma">
                <div className="choice">
                  <button className="ok" onClick={() => send({ type: "musicJudge", ok: true })}>
                    Rätt
                  </button>
                  <button className="bad" onClick={() => send({ type: "musicJudge", ok: false })}>
                    Fel
                  </button>
                </div>
              </AnswerBox>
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
            <HostSkip ctx={ctx} label={r.index + 1 < r.total || !isLyric ? "Nästa låt" : "Fortsätt"} />
          </>
        )}
      </section>
    );
}
