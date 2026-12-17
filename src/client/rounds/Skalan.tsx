import { useEffect, useState } from "react";
import type { ScaleView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { TeamDot } from "./common";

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
  useEffect(() => {
    setValue(50);
    setPeek(false);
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
  const giverName = r.giver ? ctx.playerName(r.giver) : "Spelare 1";
  const color = ctx.teamColor(r.teamId);
  const showTarget = r.step === "result" || iGive || (shared && peek);

  return (
    <section>
      <h2 className="title">Skalan</h2>
      <p className="hint">
        Tur {r.index + 1} av {r.total} · <TeamDot color={color} /> {ctx.teamName(r.teamId)}
      </p>

      <ScaleBar r={r} target={showTarget ? r.target : undefined} guess={r.step === "clue" && myTurn && !iGive ? value : r.guess} color={color} />

      {r.step === "clue" && (
        <>
          {iGive && (
            <p className="pass-phone">
              🤫 Ditt hemliga tal är <strong>{r.target}</strong>. Säg en ledtråd högt som ligger där mellan {r.left.toLowerCase()} och{" "}
              {r.right.toLowerCase()}. Ditt lag gissar.
            </p>
          )}
          {shared && (
            <button className="big" onClick={() => setPeek(!peek)}>
              {peek ? `Talet är ${r.target}. Dölj det och lämna över` : `${giverName}: visa det hemliga talet (ingen annan tittar!)`}
            </button>
          )}
          {myTurn && !iGive && !peek && (
            <div className="scale-guess">
              <p className="hint">
                {shared ? "Lyssna på ledtråden och dra reglaget dit ni tror att talet är." : `Lyssna på ${giverName}s ledtråd och dra reglaget.`}
              </p>
              <input type="range" min={1} max={100} value={value} onChange={(e) => setValue(Number(e.target.value))} />
              <button className="primary big" onClick={() => send({ type: "scaleGuess", value })}>
                Lås gissningen på {value}
              </button>
            </div>
          )}
          {!myTurn && (
            <p className="locked">
              {giverName} i {ctx.teamName(r.teamId)} ger en ledtråd. Lyssna! Sedan får ni säga högre eller lägre.
            </p>
          )}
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
              <div className="options two">
                <button className="primary big" onClick={() => send({ type: "scaleCounter", dir: "lower" })}>
                  ⬅ Lägre
                </button>
                <button className="primary big" onClick={() => send({ type: "scaleCounter", dir: "higher" })}>
                  Högre ➡
                </button>
              </div>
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
