import type { FilmView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerForm, TeamDot } from "./common";

/** Den egna affischen. Varje nytt steg tonas in ovanpå det som redan är ritat. */
function Poster({ r }: { r: R }) {
  return (
    <svg className={`film-poster ${r.result ? "small" : ""}`} viewBox="0 0 300 400" role="img" aria-label={r.result ? `Affisch: ${r.result.title}` : "Ritad ledtråd till en film"} style={{ background: r.bg }}>
      {r.layers.map((layer, i) => (
        // Ritningarna kommer från vår egen frågebank (film.json), aldrig från spelarna.
        <g key={`${r.index}-${i}`} className="film-layer" dangerouslySetInnerHTML={{ __html: layer }} />
      ))}
    </svg>
  );
}

export function FilmView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const pointsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {r.points[t.id] ?? 0}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Gissa filmen</h2>
        <p className="answer-reveal">Det var sista filmen!</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  const takenBy = Object.keys(r.taken).find((id) => r.taken[id] === r.currentPoints);
  const voted = !!myTeam && r.nextVotes.includes(myTeam);

  return (
    <section>
      <h2 className="title">Gissa filmen</h2>
      <p className="hint film-progress">
        Film {r.index + 1} av {r.total}
        {r.step === "answer" && (
          <>
            {" "}
            · <strong>{r.currentPoints} poäng</strong> just nu
          </>
        )}
      </p>
      <Poster r={r} />

      {r.step === "answer" && myTeam && (
        <div className="action">
          {r.myAnswer ? (
            <p className="locked">
              Ni svarade på {r.myAnswer.points} poäng: <strong>{r.myAnswer.text}</strong>
            </p>
          ) : (
            <>
              {takenBy ? (
                <p className="locked">
                  {ctx.teamName(takenBy)} svarade på {r.currentPoints} poäng.{" "}
                  {r.currentPoints > 1 ? "Ni kan svara när mer ritas." : "Det var sista chansen på den här filmen."}
                </p>
              ) : (
                <AnswerBox label="Svara här när ni vet">
                  <AnswerForm key={r.index} button="Svara" placeholder="Vilken film är det?" onSubmit={(text) => send({ type: "filmAnswer", text })} />
                </AnswerBox>
              )}
              <button className="secondary big film-next" disabled={voted} onClick={() => send({ type: "filmNext" })}>
                {voted ? "Väntar på de andra lagen…" : r.currentPoints > 1 ? `Rita mer (${r.currentPoints - 1} p)` : "Visa svaret"}
              </button>
            </>
          )}
        </div>
      )}

      {r.step === "answer" && (
        <ul className="status-list">
          {view.teams
            .filter((t) => t.id !== myTeam)
            .map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}: {r.taken[t.id] ? `svarade på ${r.taken[t.id]} p` : r.nextVotes.includes(t.id) ? "vill se mer" : "tänker…"}
              </li>
            ))}
        </ul>
      )}

      {r.result && (
        <>
          <p className="answer-reveal">
            <strong>{r.result.title}</strong> ({r.result.year})
          </p>
          <ul className="status-list">
            {view.teams.map((t) => {
              const a = r.result!.answers[t.id];
              return (
                <li key={t.id}>
                  <TeamDot color={t.color} /> {t.name}: {a ? `${a.text} (på ${a.points} p)` : "inget svar"}
                  {a && <strong> {a.ok ? `+${a.points}` : "0"}</strong>}
                </li>
              );
            })}
          </ul>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa film" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
