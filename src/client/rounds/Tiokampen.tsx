import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { TenView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { sound } from "../sound";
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
  const myPot = (myTeam && r.pots[myTeam]) || 0;

  // Svaret jag just tryckte på: väntar på facit tills servern markerat påståendet som taget.
  const [sent, setSent] = useState<{ index: number; item: number; option: number } | null>(null);
  const mine = sent && sent.index === r.index ? sent : null;
  const mineTaken = mine ? r.items[mine.item].taken : undefined;
  const feedback = mine && mineTaken && mineTaken.teamId === myTeam ? { ...r.items[mine.item], correct: mineTaken.correct } : null;
  const waiting = !!mine && !mineTaken && canPick;
  const goOn = !!feedback && canPick;
  const close = () => {
    setSent(null);
    setSel(null);
  };
  // Gick turen vidare när svaret kom stängs rutan av sig själv, även om turen hinner komma tillbaka.
  // Är laget ensamt kvar ligger den kvar tills man själv väljer att gå vidare.
  const feedbackKey = feedback ? `${r.index}-${mine!.item}` : null;
  useEffect(() => {
    if (!feedbackKey || goOn) return;
    const t = setTimeout(close, 3000);
    return () => clearTimeout(t);
    // goOn läses bara i stunden då svaret kom.
  }, [feedbackKey]);
  // Kom inget besked (t.ex. tappat nät) går det att trycka igen.
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setSent(null), 5000);
    return () => clearTimeout(t);
  }, [waiting]);

  // Rätt- eller felljud i allas telefoner när ett svar kommit in.
  const last = r.last !== undefined ? r.items[r.last] : undefined;
  const lastKey = last?.taken ? `${r.index}-${r.last}` : null;
  const heard = useRef(lastKey);
  useEffect(() => {
    if (lastKey && lastKey !== heard.current) last?.taken?.correct ? sound.right() : sound.wrong();
    heard.current = lastKey;
  }, [lastKey]);

  const pointsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {r.points[t.id] ?? 0}
          {r.placement && ` → +${r.placement[t.id] ?? 0} p`}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Tiokampen</h2>
        <p className="answer-reveal">Tiokampen är slut! Så många svar säkrade ni:</p>
        <p className="hint">Flest säkrade svar får 4 poäng, tvåan 2 och trean 1. Lika många delar den högre placeringen, inga säkrade ger 0.</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  // Vems tur det är: en rad i lagets färg överst, fylld och pulserande när det är vår tur.
  const turnBanner = r.turn && !reveal && (
    <div
      className={`ten-turn ${myTurn ? "mine" : ""}`}
      key={r.turn}
      style={{ "--turn": ctx.teamColor(r.turn) } as CSSProperties}
      aria-live="polite"
    >
      <strong>{myTurn ? "Er tur!" : `Nu spelar ${ctx.teamName(r.turn)}`}</strong>
      <span>
        {!myTurn
          ? myTeam && r.status[myTeam] === "in"
            ? "Vänta på er tur"
            : "Ni är klara med den här frågan"
          : captain
            ? `Tryck på ett alternativ${myPot > 0 ? `. Ni har ${myPot} i potten` : ""}`
            : `Prata ihop er, ${ctx.captainName(myTeam!)} trycker`}
      </span>
    </div>
  );

  return (
    <section>
      <h2 className="title ten-title">
        Tiokampen <small>fråga {r.index + 1} av {r.total}</small>
      </h2>
      {turnBanner}
      {/* Raden finns alltid, så att ringen inte hoppar när ett svar kommer. */}
      <p className={`ten-last ${last?.taken?.correct ? "ok" : "bad"}`} key={lastKey ?? "tom"} aria-live="polite">
        {last?.taken &&
          `${last.taken.correct ? "✓" : "✗"} ${ctx.teamName(last.taken.teamId)}: ${last.text}, ${last.taken.correct ? "rätt!" : "fel, ute!"}`}
      </p>
      <div className="ten-ring" key={r.index} style={{ "--turn": r.turn ? ctx.teamColor(r.turn) : undefined } as CSSProperties}>
        <div className="ten-center">{r.question}</div>
        {r.items.map((it, i) => {
          // En rund ring med ett alternativ rakt upp och ett rakt ner: då får boxarna plats utan att nudda varandra.
          const angle = (i / r.items.length) * 2 * Math.PI - Math.PI / 2;
          const x = 50 + 39 * Math.cos(angle);
          const y = 50 + 39 * Math.sin(angle);
          const t = it.taken;
          const cls = [
            "ten-item",
            t ? (t.correct ? "ok" : "bad") : "",
            sel === i && !t ? "selected" : "",
            !reveal && r.last === i ? "latest" : "",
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

      {feedback && (
        <div className="modal-backdrop" onClick={close}>
          <div className={`modal ten-modal ten-feedback ${feedback.correct ? "ok" : "bad"}`} onClick={(e) => e.stopPropagation()} role="status">
            <strong className="ten-verdict">{feedback.correct ? "✓ Rätt!" : "✗ Fel!"}</strong>
            <h3>
              {feedback.text}: {r.options[feedback.answer!]}
            </h3>
            <p className="muted">
              {feedback.correct ? `+1, ni har nu ${myPot} i potten.` : "Potten är tömd och ni är ute till nästa fråga."}
            </p>
            {goOn ? (
              <>
                <button className="primary big" onClick={close}>
                  Välj nästa
                </button>
                <button className="ok big" onClick={() => send({ type: "tenStop" })}>
                  Stanna och säkra {myPot} rätt
                </button>
              </>
            ) : (
              <button className="primary big" onClick={close}>
                Okej
              </button>
            )}
          </div>
        </div>
      )}
      {canPick && sel !== null && !feedback && !r.items[sel].taken && (
        <div className="modal-backdrop" onClick={() => !waiting && setSel(null)}>
          <div className="modal ten-modal" onClick={(e) => e.stopPropagation()}>
            <p className="muted">{r.question}</p>
            <h3>{r.items[sel].text}</h3>
            <div className="choice">
              {r.options.map((o, k) => (
                <button
                  key={k}
                  className={`primary big ${waiting && mine?.option === k ? "ten-sent" : ""}`}
                  disabled={waiting}
                  onClick={() => {
                    setSent({ index: r.index, item: sel, option: k });
                    send({ type: "tenAnswer", item: sel, option: k });
                  }}
                >
                  {o}
                </button>
              ))}
            </div>
            {myPot > 0 && (
              <button className="ok big" disabled={waiting} onClick={() => send({ type: "tenStop" })}>
                Stanna och säkra {myPot} rätt
              </button>
            )}
            <button className="link" disabled={waiting} onClick={() => setSel(null)}>
              Välj ett annat
            </button>
          </div>
        </div>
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
          <p className="hint">Säkrade svar hittills:</p>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa fråga" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
