import { useEffect, useState } from "react";
import type { TenView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { TeamDot } from "./common";

const STATUS = { in: "med", stopped: "stannade", out: "ute" } as const;

export function TenView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const myTurn = !!myTeam && r.turn === myTeam;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [r.index, r.turn, r.step]);
  const canPick = myTurn && captain && r.step === "turn";
  const reveal = r.step === "result" || r.step === "done";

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
        <h2 className="title">Tiokampen</h2>
        <p className="answer-reveal">Tiokampen är slut! Säkrade poäng:</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  return (
    <section>
      <h2 className="title">Tiokampen</h2>
      <p className="hint">
        Fråga {r.index + 1} av {r.total}
      </p>
      <div className="ten-ring" key={r.index}>
        <div className="ten-center">{r.question}</div>
        {r.items.map((it, i) => {
          // En oval ring, förskjuten ett halvt steg så att inget alternativ hamnar rakt upp eller ner.
          const angle = ((i + 0.5) / r.items.length) * 2 * Math.PI - Math.PI / 2;
          const x = 50 + 39 * Math.cos(angle);
          const y = 50 + 44 * Math.sin(angle);
          const t = it.taken;
          const cls = [
            "ten-item",
            t ? (t.correct ? "ok" : "bad") : "",
            sel === i ? "selected" : "",
            reveal && !t ? "revealed" : "",
          ].join(" ");
          return (
            <button
              key={i}
              className={cls}
              style={{ left: `${x}%`, top: `${y}%`, borderColor: t ? ctx.teamColor(t.teamId) : undefined, animationDelay: `${i * 40}ms` }}
              disabled={!canPick || !!t}
              onClick={() => setSel(i)}
            >
              <span>{it.text}</span>
              {it.answer !== undefined && (
                <small>
                  {t ? (t.correct ? "✓ " : "✗ ") : ""}
                  {r.options[it.answer]}
                </small>
              )}
            </button>
          );
        })}
      </div>

      {canPick && sel === null && (
        <p className="lead">
          Er tur! Tryck på ett alternativ.{(r.pots[myTeam!] ?? 0) > 0 && ` Ni har ${r.pots[myTeam!]} i potten.`}
        </p>
      )}
      {canPick && sel !== null && (
        <div className="modal-backdrop" onClick={() => setSel(null)}>
          <div className="modal ten-modal" onClick={(e) => e.stopPropagation()}>
            <p className="muted">{r.question}</p>
            <h3>{r.items[sel].text}</h3>
            <div className="choice">
              {r.options.map((o, k) => (
                <button key={k} className="primary big" onClick={() => send({ type: "tenAnswer", item: sel, option: k })}>
                  {o}
                </button>
              ))}
            </div>
            {(r.pots[myTeam!] ?? 0) > 0 && (
              <button className="ok big" onClick={() => send({ type: "tenStop" })}>
                Stanna och säkra {r.pots[myTeam!]} p
              </button>
            )}
            <button className="link" onClick={() => setSel(null)}>
              Välj ett annat
            </button>
          </div>
        </div>
      )}
      {!reveal && r.turn && !(myTurn && captain) && (
        <p className="hint">
          {myTurn
            ? `Er tur! Prata ihop er, ${ctx.captainName(myTeam!)} trycker.`
            : `${ctx.teamName(r.turn)} väljer…`}
        </p>
      )}

      <ul className="ten-teams">
        {r.order.map((id) => (
          <li key={id} className={`${r.turn === id ? "active" : ""} ${r.status[id]}`} style={{ borderColor: ctx.teamColor(id) }}>
            <TeamDot color={ctx.teamColor(id)} /> {ctx.teamName(id)}
            <span>
              pott <strong>{r.pots[id] ?? 0}</strong> · {STATUS[r.status[id] ?? "in"]}
            </span>
          </li>
        ))}
      </ul>

      {reveal && (
        <>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa fråga" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
