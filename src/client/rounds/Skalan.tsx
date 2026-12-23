import { useEffect, useState } from "react";
import type { ScaleView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

/** Poängzonerna runt talet: ±3 ger 4, ±8 ger 3, ±14 ger 2. */
const BANDS: [number, number][] = [
  [14, 2],
  [8, 3],
  [3, 4],
];

function ScaleBar({ r, target, guess, color }: { r: R; target?: number; guess: number | null; color: string }) {
  const pos = (v: number) => `${((v - 1) / 99) * 100}%`;
  return (
    <div className="scale">
      <div className="scale-labels">
        <span>⬅ {r.left}</span>
        <span>{r.right} ➡</span>
      </div>
      <div className="scale-bar">
        {target !== undefined &&
          BANDS.map(([w, p]) => (
            <span
              key={p}
              className={`scale-band b${p}`}
              style={{ left: pos(Math.max(1, target - w)), right: `${100 - parseFloat(pos(Math.min(100, target + w)))}%` }}
            >
              {p === 4 ? "4" : ""}
            </span>
          ))}
        {target !== undefined && <span className="scale-mark target" style={{ left: pos(target) }} />}
        {guess !== null && <span className="scale-mark guess" style={{ left: pos(guess), background: color }} />}
      </div>
      <div className="scale-ticks">
        <span>1</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  );
}

export function ScaleView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const myTeam = me.teamId;
  const [value, setValue] = useState(50);
  const [peek, setPeek] = useState(false);
  const [handed, setHanded] = useState(false);
  useEffect(() => {
    setValue(50);
    setPeek(false);
    setHanded(false);
  }, [r.index]);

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
        <h2 className="title">Skalan</h2>
        <p className="answer-reveal">Skalan är slut! 🎚️</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  const myTurn = myTeam === r.teamId;
  const iGive = r.giver === me.id;
  const shared = myTurn && r.giver === null;
  const giverName = r.giver ? ctx.playerName(r.giver) : ctx.slotName(r.teamId, 0);
  const color = ctx.teamColor(r.teamId);
  const showTarget = r.step === "result" || iGive || (shared && peek);

  return (
    <section>
      <h2 className="title">Skalan</h2>
      <p className="hint">
        Tur {r.index + 1} av {r.total} · <TeamDot color={color} /> {ctx.teamName(r.teamId)}
      </p>

      <ScaleBar r={r} target={showTarget ? r.target : undefined} guess={r.step === "guess" && myTurn && !iGive ? (shared && !handed ? null : value) : r.guess} color={color} />

      {r.step === "clue" && (
        <>
          {iGive && (
            <>
              <p className="pass-phone">
                🤫 Spelet har valt talet <strong>{r.target}</strong>. Säg en ledtråd högt som ligger där mellan {r.left.toLowerCase()} och{" "}
                {r.right.toLowerCase()}. Visa inte skärmen!
              </p>
              <button className="primary big" onClick={() => send({ type: "scaleClueGiven" })}>
                Jag har sagt min ledtråd
              </button>
            </>
          )}
          {shared && !peek && (
            <>
              <ol className="scale-steps">
                <li className="now">
                  <strong>{giverName}</strong> tar telefonen först, tittar på det hemliga talet och säger en ledtråd högt.
                </li>
                <li>Sedan går telefonen över till resten av laget, som drar reglaget.</li>
              </ol>
              <p className="pass-phone">📱 Ge telefonen till {giverName}. Ingen annan får titta!</p>
              <button className="primary big" onClick={() => setPeek(true)}>
                Jag är {giverName}: visa talet
              </button>
            </>
          )}
          {shared && peek && (
            <>
              <p className="pass-phone">
                🤫 Bara för {giverName}: spelet har valt talet <strong>{r.target}</strong>. Tänk ut en ledtråd som ligger där mellan{" "}
                {r.left.toLowerCase()} och {r.right.toLowerCase()} och säg den högt. Ge inte bort telefonen än!
              </p>
              <button className="primary big" onClick={() => send({ type: "scaleClueGiven" })}>
                Jag har sagt ledtråden: dölj talet
              </button>
            </>
          )}
          {myTurn && !iGive && !shared && <p className="locked">{giverName} tittar på det hemliga talet och ger snart en ledtråd. Lyssna!</p>}
          {!myTurn && (
            <p className="locked">
              {giverName} i {ctx.teamName(r.teamId)} ger en ledtråd. Lyssna! Sedan får ni säga högre eller lägre.
            </p>
          )}
        </>
      )}

      {r.step === "guess" && (
        <>
          {shared && !handed && (
            <>
              <p className="pass-phone">📱 Talet är dolt. {giverName}, lämna nu telefonen till resten av laget!</p>
              <button className="primary big" onClick={() => setHanded(true)}>
                Vi har telefonen: gissa
              </button>
            </>
          )}
          {myTurn && !iGive && (!shared || handed) && (
            <AnswerBox label="Er tur! Gissa talet">
              <div className="scale-guess">
                <p className="hint">Dra reglaget dit ni tror att talet ligger, utifrån ledtråden.</p>
                <input type="range" min={1} max={100} value={value} onChange={(e) => setValue(Number(e.target.value))} />
                <button className="primary big" onClick={() => send({ type: "scaleGuess", value })}>
                  Lås gissningen på {value}
                </button>
              </div>
            </AnswerBox>
          )}
          {iGive && <p className="locked">Ditt lag gissar nu. Inga fler ledtrådar!</p>}
          {!myTurn && <p className="locked">{ctx.teamName(r.teamId)} gissar…</p>}
        </>
      )}

      {r.step === "counter" && (
        <>
          <p className="answer-reveal">
            {ctx.teamName(r.teamId)} gissade <strong>{r.guess}</strong>
          </p>
          {!myTurn && myTeam && !r.counter[myTeam] && (
            <>
              <p className="hint">Ligger det hemliga talet lägre eller högre?</p>
              <AnswerBox label="Er tur! Högre eller lägre?">
                <div className="options two">
                  <button className="primary big" onClick={() => send({ type: "scaleCounter", dir: "lower" })}>
                    ⬅ Lägre
                  </button>
                  <button className="primary big" onClick={() => send({ type: "scaleCounter", dir: "higher" })}>
                    Högre ➡
                  </button>
                </div>
              </AnswerBox>
            </>
          )}
          {!myTurn && myTeam && r.counter[myTeam] && <p className="locked">Ni sa {r.counter[myTeam] === "higher" ? "högre" : "lägre"}. Väntar…</p>}
          {myTurn && <p className="locked">Motståndarna säger högre eller lägre…</p>}
        </>
      )}

      {r.step === "result" && (
        <>
          <p className="answer-reveal">
            Talet var <strong>{r.target}</strong>
            {r.guess !== null ? <> och {ctx.teamName(r.teamId)} gissade {r.guess}.</> : <>. Ingen gissning lämnades.</>}
          </p>
          <ul className="status-list">
            {view.teams.map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} /> {t.name}
                {t.id !== r.teamId && r.counter[t.id] ? ` sa ${r.counter[t.id] === "higher" ? "högre" : "lägre"}` : ""}:{" "}
                <strong>+{r.gained?.[t.id] ?? 0}</strong>
              </li>
            ))}
          </ul>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa lag" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
