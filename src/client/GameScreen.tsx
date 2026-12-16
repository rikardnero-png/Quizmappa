import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Action, View } from "../shared/types";
import { useCountdown, useGame } from "./useGame";
import { ResanView } from "./rounds/Resan";
import { Topp10View } from "./rounds/Topp10";
import { TidslinjenView } from "./rounds/Tidslinjen";
import { FinalView, FinishedView, TiebreakView } from "./rounds/Final";
import { ProcentenView } from "./rounds/Procenten";
import { BrainView } from "./rounds/Hjarnslappet";
import { TrustView } from "./rounds/Litar";
import { DuelView } from "./rounds/Duellen";
import { PingView } from "./rounds/Pingpong";
import { NearView } from "./rounds/Narmast";

export interface Props {
  code: string;
  name: string;
  create: boolean;
  onLeave: () => void;
  onCodeTaken: () => void;
}

/** Det varje vy behöver för att visa spelet och skicka svar. */
export interface Ctx {
  view: View;
  send: (a: Action) => void;
  teamName: (id: string) => string;
  teamColor: (id: string) => string;
  captainName: (teamId: string) => string;
  playerName: (playerId: string) => string;
  amCaptainOf: (teamId: string) => boolean;
}

export function GameScreen(props: Props) {
  const game = useGame(props.code, props.name, props.create, props.onCodeTaken);
  const { view, status, error } = game;

  if (status === "notFound") {
    return (
      <main className="center">
        <h2>Hittade inget spel med koden {props.code}</h2>
        <p>Kontrollera koden med den som skapade spelet.</p>
        <button className="primary" onClick={props.onLeave}>
          Tillbaka
        </button>
      </main>
    );
  }
  if (!view || !view.me) {
    return (
      <main className="center">
        <div className="spinner" />
        <p>Ansluter till spelet…</p>
      </main>
    );
  }

  const ctx: Ctx = {
    view,
    send: game.send,
    teamName: (id) => view.teams.find((t) => t.id === id)?.name ?? "?",
    teamColor: (id) => view.teams.find((t) => t.id === id)?.color ?? "#888",
    captainName: (teamId) => {
      const cid = view.teams.find((t) => t.id === teamId)?.captainId;
      return view.players.find((p) => p.id === cid)?.name ?? "kaptenen";
    },
    playerName: (id) => view.players.find((p) => p.id === id)?.name ?? "?",
    amCaptainOf: (teamId) => view.me?.teamId === teamId && !!view.me?.isCaptain,
  };

  return (
    <div className="game">
      {status !== "open" && <div className="banner">Tappade anslutningen, försöker igen…</div>}
      {view.phase === "lobby" ? (
        <Lobby ctx={ctx} onLeave={props.onLeave} />
      ) : (
        <>
          <TopBar ctx={ctx} onLeave={props.onLeave} />
          <Timer deadline={view.deadline} clockOffset={game.clockOffset} />
          <main className="stage">
            <Phase ctx={ctx} />
          </main>
          <Scoreboard ctx={ctx} />
        </>
      )}
      {error && (
        <div className="toast" onClick={game.clearError}>
          {error}
        </div>
      )}
    </div>
  );
}

function Phase({ ctx }: { ctx: Ctx }) {
  const { view } = ctx;
  switch (view.phase) {
    case "choose":
      return <Choose ctx={ctx} />;
    case "round": {
      const r = view.round!;
      switch (r.kind) {
        case "resan":
          return <ResanView ctx={ctx} r={r} />;
        case "topp10":
          return <Topp10View ctx={ctx} r={r} />;
        case "tidslinjen":
          return <TidslinjenView ctx={ctx} r={r} />;
        case "procenten":
          return <ProcentenView ctx={ctx} r={r} />;
        case "hjarnslappet":
          return <BrainView ctx={ctx} r={r} />;
        case "litar":
          return <TrustView ctx={ctx} r={r} />;
        case "duellen":
          return <DuelView ctx={ctx} r={r} />;
        case "pingpong":
          return <PingView ctx={ctx} r={r} />;
        case "narmast":
          return <NearView ctx={ctx} r={r} />;
      }
      return null;
    }
    case "standings":
      return <Standings ctx={ctx} />;
    case "final":
      return <FinalView ctx={ctx} />;
    case "tiebreak":
      return <TiebreakView ctx={ctx} />;
    case "finished":
      return <FinishedView ctx={ctx} />;
    default:
      return null;
  }
}

// ---------- Lobby ----------

function Lobby({ ctx, onLeave }: { ctx: Ctx; onLeave: () => void }) {
  const { view, send } = ctx;
  const me = view.me!;
  const link = `${location.origin}/?kod=${view.code}`;
  const [qr, setQr] = useState("");
  const [editing, setEditing] = useState(false);
  const [teamName, setTeamName] = useState("");

  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, width: 240 }).then(setQr);
  }, [link]);

  const filledTeams = view.teams.filter((t) => view.players.some((p) => p.teamId === t.id)).length;

  return (
    <main className="lobby">
      <div className="code-box">
        <span>Spelkod</span>
        <strong>{view.code}</strong>
      </div>
      {qr && <img className="qr" src={qr} alt={`QR-kod för att gå med i spel ${view.code}`} />}
      {"share" in navigator && (
        <button className="link" onClick={() => navigator.share({ title: "Quizmappa", url: link }).catch(() => {})}>
          Dela länk till spelet
        </button>
      )}

      <h2>Lagen</h2>
      <div className="teams">
        {view.teams.map((t) => {
          const members = view.players.filter((p) => p.teamId === t.id);
          const mine = me.teamId === t.id;
          return (
            <div key={t.id} className={`team-card ${mine ? "mine" : ""}`} style={{ borderColor: t.color }}>
              <div className="team-head" style={{ background: t.color }}>
                {mine && editing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      send({ type: "renameTeam", teamId: t.id, name: teamName });
                      setEditing(false);
                    }}
                  >
                    <input autoFocus value={teamName} maxLength={24} onChange={(e) => setTeamName(e.target.value)} />
                  </form>
                ) : (
                  <span>{t.name}</span>
                )}
                {mine && !editing && (
                  <button
                    className="tiny"
                    onClick={() => {
                      setTeamName(t.name);
                      setEditing(true);
                    }}
                  >
                    Byt namn
                  </button>
                )}
              </div>
              <ul>
                {members.map((p) => (
                  <li key={p.id} className={p.connected ? "" : "offline"}>
                    {p.name}
                    {p.id === view.hostId && <span className="tag">värd</span>}
                    {p.id === me.id && <span className="tag">du</span>}
                  </li>
                ))}
                {!members.length && <li className="muted">Ingen ännu</li>}
              </ul>
              {!mine && members.length < 4 && (
                <button className="secondary small" onClick={() => send({ type: "setTeam", teamId: t.id })}>
                  Byt till det här laget
                </button>
              )}
            </div>
          );
        })}
      </div>

      {me.isHost ? (
        <div className="host-panel">
          {view.teams.length < 4 && (
            <button className="secondary" onClick={() => send({ type: "addTeam" })}>
              Lägg till ett lag
            </button>
          )}
          <div className="segmented">
            <span>Längd</span>
            {[5, 8].map((n) => (
              <button
                key={n}
                className={view.settings.rounds === n ? "active" : ""}
                onClick={() => send({ type: "setRounds", rounds: n })}
              >
                {n === 5 ? "Kort (5 omgångar)" : `Standard (${n} omgångar)`}
              </button>
            ))}
          </div>
          <button className="primary big" disabled={filledTeams < 2} onClick={() => send({ type: "start" })}>
            Starta spelet
          </button>
          {filledTeams < 2 && <p className="hint">Det behövs minst två lag med spelare.</p>}
        </div>
      ) : (
        <p className="waiting">Väntar på att värden startar spelet…</p>
      )}
      <p className="hint">Spela individuellt? Lägg en person i varje lag (upp till fyra).</p>
      <button className="link" onClick={onLeave}>
        Lämna spelet
      </button>
    </main>
  );
}

// ---------- Ramen runt spelet ----------

function TopBar({ ctx, onLeave }: { ctx: Ctx; onLeave: () => void }) {
  const { view } = ctx;
  const me = view.me!;
  const [menu, setMenu] = useState(false);
  const label =
    view.phase === "final" || view.phase === "tiebreak"
      ? "Final"
      : view.phase === "finished"
        ? "Slut"
        : `Omgång ${view.roundNo} av ${view.settings.rounds}`;
  return (
    <header className="topbar">
      <button className="back-btn" onClick={() => setMenu(true)} aria-label="Tillbaka">
        ‹ Tillbaka
      </button>
      <span className="round-label">{label}</span>
      {me.teamId && (
        <span className="me" style={{ background: ctx.teamColor(me.teamId) }}>
          {me.name}
          {me.isCaptain && " · kapten"}
        </span>
      )}
      {menu && (
        <div className="modal-backdrop" onClick={() => setMenu(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Vill ni avbryta?</h3>
            {me.isHost ? (
              <>
                <p className="hint">Quizet avbryts för alla och ni kommer tillbaka till lobbyn. Poängen nollställs.</p>
                <button
                  className="danger big"
                  onClick={() => {
                    setMenu(false);
                    ctx.send({ type: "abortGame" });
                  }}
                >
                  Avbryt quizet för alla
                </button>
              </>
            ) : (
              <p className="hint">Bara värden kan avbryta quizet för alla. Du kan lämna själv och gå med igen med samma kod.</p>
            )}
            <button className="big" onClick={onLeave}>
              Lämna spelet (bara jag)
            </button>
            <button className="primary big" onClick={() => setMenu(false)}>
              Fortsätt spela
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

function Timer({ deadline, clockOffset }: { deadline: number | null; clockOffset: number }) {
  const left = useCountdown(deadline, clockOffset);
  const total = useRef<{ deadline: number | null; seconds: number }>({ deadline: null, seconds: 1 });
  if (deadline !== total.current.deadline && left !== null) {
    total.current = { deadline, seconds: Math.max(left, 1) };
  }
  if (left === null) return <div className="timer empty" />;
  const pct = Math.min(100, (left / total.current.seconds) * 100);
  return (
    <div className={`timer ${left < 6 ? "urgent" : ""}`}>
      <div className="bar" style={{ width: `${pct}%` }} />
      <span>{Math.ceil(left)}</span>
    </div>
  );
}

function Scoreboard({ ctx }: { ctx: Ctx }) {
  return (
    <footer className="scoreboard">
      {ctx.view.teams.map((t) => (
        <div key={t.id} className="score" style={{ background: t.color }}>
          <span>{t.name}</span>
          <strong>{t.score}</strong>
        </div>
      ))}
    </footer>
  );
}

// ---------- Kategorival och ställning ----------

function Choose({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const chooser = view.chooserTeamId!;
  const mine = ctx.amCaptainOf(chooser);
  return (
    <section>
      <h2 className="title">
        {mine ? "Välj kategori" : <>{ctx.teamName(chooser)} väljer kategori</>}
      </h2>
      {!mine && view.me!.teamId === chooser && <p className="hint">Prata ihop er. {ctx.captainName(chooser)} väljer.</p>}
      <div className="categories">
        {view.categories.map((c) => (
          <button
            key={c.id}
            className="category"
            disabled={!mine || c.usesLeft <= 0}
            onClick={() => send({ type: "chooseCategory", category: c.id })}
          >
            <strong>{c.name}</strong>
            <span>{c.short}</span>
            <em>{c.usesLeft <= 0 ? "Förbrukad" : `Kvar: ${c.usesLeft}`}</em>
          </button>
        ))}
      </div>
      {mine && <p className="hint">Väljer ni inte i tid slumpas en kategori.</p>}
    </section>
  );
}

function Standings({ ctx }: { ctx: Ctx }) {
  const { view } = ctx;
  const deltas = view.lastRoundResult?.deltas ?? {};
  const sorted = [...view.teams].sort((a, b) => b.score - a.score);
  const last = view.roundNo >= view.settings.rounds;
  return (
    <section>
      <h2 className="title">Ställning</h2>
      <ol className="standings">
        {sorted.map((t) => (
          <li key={t.id} style={{ borderColor: t.color }}>
            <span className="name">{t.name}</span>
            {(deltas[t.id] ?? 0) !== 0 && (
              <span className={`delta ${deltas[t.id] > 0 ? "plus" : "minus"}`}>
                {deltas[t.id] > 0 ? "+" : ""}
                {deltas[t.id]}
              </span>
            )}
            <strong>{t.score}</strong>
          </li>
        ))}
      </ol>
      <p className="hint">{last ? "Nästa: finalen Allt eller inget." : `Nästa: ${ctx.teamName(nextChooser(view))} väljer kategori.`}</p>
      <HostSkip ctx={ctx} />
    </section>
  );
}

function nextChooser(view: View): string {
  const i = view.teams.findIndex((t) => t.id === view.chooserTeamId);
  return view.teams[(i + 1) % view.teams.length].id;
}

/**
 * Fortsätt-knappen på resultatskärmarna. Värden trycker när alla har sett svaren.
 * Har värden tappat anslutningen kan vem som helst trycka.
 */
export function HostSkip({ ctx, label = "Fortsätt" }: { ctx: Ctx; label?: string }) {
  const { view } = ctx;
  const host = view.players.find((p) => p.id === view.hostId);
  const canPress = view.me?.isHost || !host?.connected;
  if (!canPress) return <p className="hint">Väntar på att {host?.name ?? "värden"} trycker Fortsätt…</p>;
  return (
    <button className="primary big" onClick={() => ctx.send({ type: "skip" })}>
      {label}
    </button>
  );
}

export function formatYear(year: number): string {
  return year < 0 ? `${-year} f.Kr.` : String(year);
}
