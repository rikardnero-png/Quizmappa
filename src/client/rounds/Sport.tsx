import { useState } from "react";
import type { SportView as R } from "../../shared/types";
import { formatRecord, parseRecord } from "../../shared/sportFormat";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerForm, TeamDot } from "./common";

const TYPE_LABEL = {
  athlete: "Gissa idrottaren",
  lineup: "Startelvan",
  record: "Världsrekordet",
} as const;

export function SportView({ ctx, r }: { ctx: Ctx; r: R }) {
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
        <h2 className="title">Sport</h2>
        <p className="answer-reveal">Sporten är slut! ⚽</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  const answering = r.step === "answer" && !!myTeam && !r.myAnswer;

  return (
    <section>
      <h2 className="title">Sport</h2>
      <p className="hint">
        Fråga {r.index + 1} av {r.total} · {TYPE_LABEL[r.type]}
      </p>

      {r.athlete && (
        <>
          <p className="hint">Vem är idrottaren? Svara tidigt för fler poäng. Ett lag per poängnivå.</p>
          <ol className="clues">
            {r.athlete.clues.map((c, i) => (
              <li key={i} className={i === r.athlete!.clues.length - 1 && r.step === "answer" ? "latest" : ""}>
                <span className="hint">{[3, 2, 1][i]} p</span> {c}
              </li>
            ))}
          </ol>
          {r.step === "answer" && myTeam && !r.myAnswer && (
            <>
              {Object.values(r.athlete.taken).includes(r.athlete.points) ? (
                <p className="locked">Ett annat lag har svarat på {r.athlete.points} poäng. Vänta på nästa ledtråd.</p>
              ) : (
                <AnswerBox key={r.index} label="Svara här när ni vet">
                  <AnswerForm
                    button={`Svara (${r.athlete.points} p)`}
                    placeholder="Idrottarens namn"
                    onSubmit={(text) => send({ type: "sportAnswer", text })}
                  />
                </AnswerBox>
              )}
              {r.athlete.points > 1 && (
                <button
                  className="big continue-trip"
                  disabled={r.athlete.nextVotes.includes(myTeam)}
                  onClick={() => send({ type: "sportNext" })}
                >
                  {r.athlete.nextVotes.includes(myTeam) ? "Väntar på de andra lagen…" : "Nästa ledtråd ⏭"}
                </button>
              )}
            </>
          )}
        </>
      )}

      {r.lineup && (
        <>
          <p className="question" key={r.index}>
            {r.lineup.title}. Vilka två spelare saknas?
          </p>
          <div className="pitch">
            {[...r.lineup.rows].reverse().map((row, i) => (
              <div className="pitch-row" key={i}>
                {row.map((name, j) => (
                  <span
                    key={j}
                    className={`pitch-player ${name === null ? "missing" : ""} ${name && r.lineup!.hidden.includes(name) ? "revealed" : ""}`}
                  >
                    {name ?? "?"}
                  </span>
                ))}
              </div>
            ))}
          </div>
          {answering && (
            <AnswerBox key={r.index} label="Skriv ert svar">
              <LineupForm
                onSubmit={(names) => send({ type: "sportAnswer", names })}
              />
            </AnswerBox>
          )}
        </>
      )}

      {r.record && (
        <>
          <p className="hint">Världsrekord. Närmast vinner!</p>
          <p className="question big-q" key={r.index}>
            🏅 {r.record.event}
          </p>
          {answering && (
            <AnswerBox key={r.index} label="Skriv ert svar">
              <RecordForm
                unit={r.record.unit}
                onSubmit={(value) => send({ type: "sportAnswer", value })}
              />
            </AnswerBox>
          )}
        </>
      )}

      {r.step === "answer" && (
        <>
          {r.myAnswer && (
            <p className="locked">Ert svar är skickat. Väntar på de andra…</p>
          )}
          <ul className="status-list">
            {view.teams.map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}:{" "}
                {r.answered[t.id] ? "har svarat ✓" : "tänker…"}
              </li>
            ))}
          </ul>
        </>
      )}

      {r.step === "result" && r.result && (
        <>
          <p className="answer-reveal">
            Rätt svar: <strong>{r.result.correct}</strong>
            {r.result.holder && (
              <span className="hint"> ({r.result.holder})</span>
            )}
          </p>
          <ul className="status-list">
            {view.teams.map((t) => {
              const a = r.result!.answers[t.id];
              return (
                <li key={t.id}>
                  <TeamDot color={t.color} /> {t.name}:{" "}
                  {a ? a.text || "–" : "inget svar"}
                  {a && <strong> {a.gained > 0 ? `+${a.gained}` : "0"}</strong>}
                </li>
              );
            })}
          </ul>
          {pointsRow}
          <HostSkip
            ctx={ctx}
            label={r.index + 1 < r.total ? "Nästa fråga" : "Fortsätt"}
          />
        </>
      )}
    </section>
  );
}

function LineupForm({ onSubmit }: { onSubmit: (names: string[]) => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const ok = a.trim() || b.trim();
  return (
    <form
      className="answer-form sport-names"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSubmit([a.trim(), b.trim()]);
      }}
    >
      <input
        value={a}
        maxLength={60}
        placeholder="Spelare 1"
        onChange={(e) => setA(e.target.value)}
        autoComplete="off"
      />
      <input
        value={b}
        maxLength={60}
        placeholder="Spelare 2"
        onChange={(e) => setB(e.target.value)}
        autoComplete="off"
      />
      <button className="primary" disabled={!ok}>
        Svara
      </button>
    </form>
  );
}

function RecordForm({
  unit,
  onSubmit,
}: {
  unit: "m" | "s";
  onSubmit: (value: number) => void;
}) {
  const [text, setText] = useState("");
  const value = parseRecord(text, unit);
  return (
    <>
      <form
        className="answer-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (value !== null) onSubmit(value);
        }}
      >
        <input
          value={text}
          inputMode={unit === "m" ? "decimal" : "text"}
          maxLength={12}
          placeholder={
            unit === "m" ? "Meter, t.ex. 8,50" : "Tid, t.ex. 9,80 eller 2:05:00"
          }
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
        />
        <button className="primary" disabled={value === null}>
          Svara
        </button>
      </form>
      {value !== null && (
        <p className="hint">Ni svarar {formatRecord(value, unit)}</p>
      )}
    </>
  );
}
