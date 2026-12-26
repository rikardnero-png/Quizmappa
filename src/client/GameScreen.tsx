import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Action, CategoryId, View } from "../shared/types";
import { CATEGORY_INFO, OPTIONAL_CATEGORIES } from "../shared/types";
import { adoptPlayerId, useCountdown, useGame } from "./useGame";
import { clearSession } from "./session";
import { useMuted, useTimerSounds, useTurnSound } from "./sound";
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
import { MusicView } from "./rounds/Musik";
import { FlockView } from "./rounds/Flocken";
import { SportView } from "./rounds/Sport";
import { ScaleView } from "./rounds/Skalan";
import { GreedView } from "./rounds/Girig";
import { HurdleView } from "./rounds/Hinderbana";
import { FilmView } from "./rounds/Film";
import { PushView } from "./rounds/Knuffrummen";
import { TagView } from "./rounds/Datten";
import { Boosters } from "./Boosters";
import { IntroView } from "./Intro";
import { TenView } from "./rounds/Tiokampen";
import { ScoreBox } from "./effects";
import { CategoryIcon, Icon } from "./icons";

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
  /** Namn på spelare nr i (0-baserat) i ett lag som delar telefon. */
  slotName: (teamId: string, i: number) => string;
  amCaptainOf: (teamId: string) => boolean;
  /** Serverns klocka minus mobilens, i millisekunder. */
  clockOffset: number;
}

export function GameScreen(props: Props) {
  const game = useGame(props.code, props.name, props.create, props.onCodeTaken);
  const { view, status, error } = game;
  useTurnSound(view);
  useEffect(() => {
    if (status === "notFound") clearSession();
  }, [status]);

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
    slotName: (teamId, i) =>
      view.teams.find((t) => t.id === teamId)?.names?.[i]?.trim() ||
      view.players.filter((p) => p.teamId === teamId)[i]?.name ||
      `Spelare ${i + 1}`,
    amCaptainOf: (teamId) => view.me?.teamId === teamId && !!view.me?.isCaptain,
    clockOffset: game.clockOffset,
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
            <div className="screen-in" key={`${view.phase}-${view.roundNo}`}>
              {view.me.teamId || view.phase === "finished" ? <Phase ctx={ctx} /> : <LateJoin ctx={ctx} />}
            </div>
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
    case "intro":
      return <IntroView ctx={ctx} category={view.currentCategory!} />;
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
          return <TrustView key={r.index} ctx={ctx} r={r} />;
        case "duellen":
          return <DuelView ctx={ctx} r={r} />;
        case "pingpong":
          return <PingView ctx={ctx} r={r} />;
        case "narmast":
          return <NearView ctx={ctx} r={r} />;
        case "musik":
          return <MusicView ctx={ctx} r={r} />;
        case "flocken":
          return <FlockView ctx={ctx} r={r} />;
        case "tiokampen":
          return <TenView ctx={ctx} r={r} />;
        case "sport":
          return <SportView ctx={ctx} r={r} />;
        case "skalan":
          return <ScaleView ctx={ctx} r={r} />;
        case "girig":
          return <GreedView ctx={ctx} r={r} />;
        case "hinderbana":
          return <HurdleView ctx={ctx} r={r} />;
        case "film":
          return <FilmView ctx={ctx} r={r} />;
        case "knuffrummen":
          return <PushView ctx={ctx} r={r} />;
        case "datten":
          return <TagView ctx={ctx} r={r} />;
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

/**
 * Någon som kommer in mitt i spelet utan lag: antingen tar man tillbaka sin plats
 * (bytt eller laddat om telefonen) eller går med i ett lag. Poängen ligger kvar hos laget.
 */
function LateJoin({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const me = view.me!;
  const away = view.players.filter((p) => p.teamId && !p.connected);
  return (
    <section>
      <h2 className="title">Spelet är igång</h2>
      {away.length > 0 && (
        <>
          <p className="hint">Har du tappat anslutningen eller bytt telefon? Välj vem du är, så får du tillbaka din plats.</p>
          <div className="late-seats">
            {away.map((p) => (
              <button
                key={p.id}
                className="secondary big"
                style={{ borderColor: ctx.teamColor(p.teamId!) }}
                onClick={() => {
                  send({ type: "leaveGame" });
                  adoptPlayerId(p.id);
                  setTimeout(() => location.reload(), 300);
                }}
              >
                Jag är {p.name} ({ctx.teamName(p.teamId!)})
              </button>
            ))}
          </div>
        </>
      )}
      <p className="hint">{away.length ? "Eller gå med i ett lag:" : `Hej ${me.name}! Välj ett lag att spela med:`}</p>
      <div className="late-seats">
        {view.teams.map((t) => (
          <button key={t.id} className="primary big" style={{ background: t.color }} onClick={() => send({ type: "setTeam", teamId: t.id })}>
            Gå med i {t.name}
          </button>
        ))}
      </div>
    </section>
  );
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

  const off = view.settings.off ?? [];
  const filledTeams = view.teams.filter((t) => view.players.some((p) => p.teamId === t.id)).length;

  return (
    <main className="lobby">
      <div className="lobby-top">
        <button className="icon-btn" onClick={onLeave} aria-label="Lämna spelet">
          <Icon name="back" size={20} />
        </button>
        <span className="eyebrow">Lobby</span>
        <MuteButton />
      </div>
      <div className="code-card">
        <div className="code-box">
          <span className="eyebrow">Spelkod</span>
          <strong>{view.code}</strong>
          <span className="code-help">Skanna koden eller gå in på {location.host} och skriv koden.</span>
          {"share" in navigator && (
            <button className="link share-link" onClick={() => navigator.share({ title: "Quizmappa", url: link }).catch(() => {})}>
              <Icon name="share" size={16} /> Dela länk
            </button>
          )}
        </div>
        {qr && <img className="qr" src={qr} alt={`QR-kod för att gå med i spel ${view.code}`} />}
      </div>

      <div className="section-head">
        <h2>Lagen</h2>
        <span>
          {view.players.length} {view.players.length === 1 ? "spelare" : "spelare"} anslutna
        </span>
      </div>
      <div className="teams">
        {view.teams.map((t) => {
          const members = view.players.filter((p) => p.teamId === t.id);
          const mine = me.teamId === t.id;
          return (
            <div
              key={t.id}
              className={`team-card ${mine ? "mine" : ""}`}
              style={mine ? { borderColor: t.color, boxShadow: `0 0 0 4px ${t.color}26` } : undefined}
            >
              <div className="team-head">
                <i className="team-dot" style={{ background: t.color }} />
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
                    <span className="avatar" style={{ background: t.color }}>
                      {p.name.slice(0, 2).toUpperCase()}
                    </span>
                    {p.name}
                    {p.id === view.hostId && <span className="tag">värd</span>}
                    {p.id === me.id && <span className="tag">du</span>}
                  </li>
                ))}
                {!members.length && <li className="muted">Ingen ännu</li>}
              </ul>
              {(mine || me.isHost) && (
                <div className="team-size">
                  <span>Antal spelare</span>
                  <button
                    className="tiny"
                    disabled={Math.max(t.size ?? 1, members.length) <= Math.max(1, members.length)}
                    onClick={() => send({ type: "setTeamSize", teamId: t.id, size: Math.max(t.size ?? 1, members.length) - 1 })}
                  >
                    −
                  </button>
                  <strong>{Math.max(t.size ?? 1, members.length, 1)}</strong>
                  <button
                    className="tiny"
                    disabled={Math.max(t.size ?? 1, members.length, 1) >= 4}
                    onClick={() => send({ type: "setTeamSize", teamId: t.id, size: Math.max(t.size ?? 1, members.length, 1) + 1 })}
                  >
                    +
                  </button>
                </div>
              )}
              {members.length > 0 && members.length < Math.max(t.size ?? 1, 1) && (
                <>
                  <p className="hint small">Laget delar telefon. Skriv allas namn:</p>
                  {(mine || me.isHost) && <PlayerNames team={t} members={members.map((m) => m.name)} send={send} />}
                </>
              )}
              {!mine && members.length < 4 && (
                <button className="secondary small" onClick={() => send({ type: "setTeam", teamId: t.id })}>
                  Byt hit
                </button>
              )}
            </div>
          );
        })}
      </div>

      {me.isHost ? (
        <div className="host-panel">
          {view.teams.length < 4 && (
            <button className="add-team" onClick={() => send({ type: "addTeam" })}>
              <Icon name="plus" size={18} /> Lägg till ett lag
            </button>
          )}
          <div className="segmented">
            <span>Längd (omgångar)</span>
            {[5, 8].map((n) => (
              <button
                key={n}
                className={view.settings.rounds === n ? "active" : ""}
                onClick={() => send({ type: "setRounds", rounds: n })}
              >
                {n === 5 ? "Kort · 5" : `Standard · ${n}`}
              </button>
            ))}
          </div>
          <label className="kids-toggle">
            <input type="checkbox" checked={!!view.settings.kids} onChange={(e) => send({ type: "setKids", kids: e.target.checked })} />
            <span>
              <strong>Barnläge</strong>
              <small>Lättare frågor. Resan, Topp 10, Musik och Sport är avstängda.</small>
            </span>
          </label>
          <div className="mini-toggles">
            <span className="eyebrow">Minispel som är med</span>
            {OPTIONAL_CATEGORIES.map((c) => (
              <label key={c} className="kids-toggle">
                <input type="checkbox" checked={!off.includes(c)} onChange={(e) => send({ type: "setCategoryOn", category: c, on: e.target.checked })} />
                <strong>{CATEGORY_INFO[c].name}</strong>
                <CategoryIcon id={c} size={32} />
              </label>
            ))}
          </div>
          <CustomLyrics count={view.customLyrics ?? 0} onSave={(text) => send({ type: "setCustomLyrics", text })} />
          <button className="primary big" disabled={filledTeams < 2} onClick={() => send({ type: "start" })}>
            Starta spelet
          </button>
          {filledTeams < 2 && <p className="hint">Det behövs minst två lag med spelare.</p>}
        </div>
      ) : (
        <>
          {view.settings.kids && <p className="kids-on">Barnläge: lättare frågor</p>}
          {off.length > 0 && <p className="kids-on">Utan {off.map((c) => CATEGORY_INFO[c].name).join(", ")}</p>}
          <p className="waiting">Väntar på att värden startar spelet…</p>
        </>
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
      <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Meny: avbryt eller lämna">
        <Icon name="back" size={20} />
      </button>
      <span className="round-label">
        <small>{label}</small>
        <strong>{roundTitle(view)}</strong>
      </span>
      <span className="topbar-right">
        <MuteButton />
        {me.teamId && (
          <span className="me" style={{ color: ctx.teamColor(me.teamId), background: `${ctx.teamColor(me.teamId)}26` }}>
            <i style={{ background: ctx.teamColor(me.teamId) }} />
            {me.name}
            {me.isCaptain && <em>kapten</em>}
          </span>
        )}
      </span>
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

/** Andra raden i toppfältet: kategorin som spelas, eller vad som händer. */
function roundTitle(view: View): string {
  switch (view.phase) {
    case "choose":
      return "Kategorival";
    case "intro":
      return view.currentCategory ? CATEGORY_INFO[view.currentCategory].name : "Regler";
    case "round":
      return view.round ? CATEGORY_INFO[view.round.kind].name : "Omgång";
    case "standings":
      return "Ställning";
    case "final":
      return "Allt eller inget";
    case "tiebreak":
      return "Utslagsfråga";
    case "finished":
      return "Resultat";
    default:
      return "Quizmappa";
  }
}

function MuteButton() {
  const [muted, toggle] = useMuted();
  return (
    <button className="mute-btn" onClick={toggle} aria-label={muted ? "Slå på ljud" : "Stäng av ljud"}>
      <Icon name={muted ? "soundOff" : "soundOn"} size={20} />
    </button>
  );
}

function Timer({ deadline, clockOffset }: { deadline: number | null; clockOffset: number }) {
  const left = useCountdown(deadline, clockOffset);
  useTimerSounds(left, deadline);
  const total = useRef<{ deadline: number | null; seconds: number }>({ deadline: null, seconds: 1 });
  if (deadline !== total.current.deadline && left !== null) {
    total.current = { deadline, seconds: Math.max(left, 1) };
  }
  if (left === null) return <div className="timer empty" />;
  const pct = Math.min(100, (left / total.current.seconds) * 100);
  return (
    <div className={`timer ${left < 6 ? "urgent" : ""}`}>
      <div className="track">
        <div className="bar" style={{ width: `${pct}%` }} />
      </div>
      <span>{formatLeft(Math.ceil(left))}</span>
    </div>
  );
}

/** Långa tider visas som minuter och sekunder. */
function formatLeft(sec: number): string {
  return sec > 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : String(sec);
}

function Scoreboard({ ctx }: { ctx: Ctx }) {
  return (
    <footer className="scoreboard">
      {ctx.view.teams.map((t) => (
        <ScoreBox key={t.id} name={t.name} score={t.score} color={t.color} />
      ))}
    </footer>
  );
}

// ---------- Kategorival och ställning ----------

function Choose({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const chooser = view.chooserTeamId!;
  const mine = ctx.amCaptainOf(chooser);
  const [open, setOpen] = useState<CategoryId | null>(null);
  const picked = view.categories.find((c) => c.id === open);
  return (
    <section>
      <div className="choose-head">
        <h2>{mine ? "Välj kategori" : <>{ctx.teamName(chooser)} väljer kategori</>}</h2>
        <p>
          {mine
            ? "Ni väljer. Prata ihop er!"
            : view.me!.teamId === chooser
              ? `Prata ihop er. ${ctx.captainName(chooser)} väljer.`
              : "Snart börjar nästa omgång."}
        </p>
      </div>
      <div className="cat-grid">
        {view.categories.map((c, i) => (
          <button
            key={c.id}
            className={`cat-card ${c.usesLeft <= 0 || c.blocked ? "used" : ""} ${open === c.id ? "active" : ""}`}
            style={{ animationDelay: `${i * 45}ms` }}
            onClick={() => setOpen(open === c.id ? null : c.id)}
          >
            <CategoryIcon id={c.id} size={40} className="cat-card-icon" />
            <span className="cat-card-name">{c.name}</span>
            {c.usesLeft <= 0 ? <span className="cat-card-used">Spelad</span> : c.blocked && <span className="cat-card-used">Ospelbar</span>}
          </button>
        ))}
      </div>
      {picked && (
        <div className="modal-backdrop" onClick={() => setOpen(null)}>
          <div className="modal cat-detail" onClick={(e) => e.stopPropagation()}>
            <div className="cat-detail-icon">
              <CategoryIcon id={picked.id} size={72} />
            </div>
            <h3>{picked.name}</h3>
            <p>{picked.short}</p>
            {picked.blocked ? (
              <p className="hint">{picked.blocked}</p>
            ) : picked.usesLeft <= 0 ? (
              <p className="hint">Den här kategorin är redan spelad.</p>
            ) : mine ? (
              <button className="primary big" onClick={() => send({ type: "chooseCategory", category: picked.id })}>
                Välj {picked.name}
              </button>
            ) : (
              <p className="hint">{ctx.teamName(chooser)} väljer kategori.</p>
            )}
            <button className="big" onClick={() => setOpen(null)}>
              Stäng
            </button>
          </div>
        </div>
      )}
      <Boosters ctx={ctx} />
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
      {view.lastRoundResult?.notes?.map((n, i) => (
        <p key={i} className="booster-note">
          {n}
        </p>
      ))}
      <p className="hint">{last ? "Nästa: finalen Allt eller inget." : `Nästa: ${ctx.teamName(nextChooser(view))} väljer kategori.`}</p>
      {!last && <p className="hint small">Boosters: använd dem nu eller medan kategorin väljs.</p>}
      <Boosters ctx={ctx} />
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
  if (!canPress) return <p className="hint">Väntar på att {host?.name ?? "värden"} trycker {label}…</p>;
  // Knappen ligger fast ovanför poängraden så att den alltid nås utan att scrolla.
  return (
    <>
      <div className="host-skip-space" />
      <button className="primary big host-skip" onClick={() => ctx.send({ type: "skip" })}>
        {label}
      </button>
    </>
  );
}

export function formatYear(year: number): string {
  return year < 0 ? `${-year} f.Kr.` : String(year);
}

/** Värden kan lägga in egna textrader till Musik. De syns aldrig för de andra i förväg. */
function CustomLyrics({ count, onSave }: { count: number; onSave: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (!open)
    return (
      <button className="link" onClick={() => setOpen(true)}>
        🎵 Egna textrader till Musik{count ? ` (${count} sparade)` : ""}
      </button>
    );
  return (
    <div className="custom-lyrics">
      <p className="hint">
        En rad per låt: <strong>textrad | låt | artist</strong>. Raderna används först i Musik del 2, och bara du ser dem.
      </p>
      <textarea
        rows={5}
        value={text}
        placeholder="textrad | låt | artist"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="choice">
        <button
          className="primary"
          onClick={() => {
            onSave(text);
            setOpen(false);
          }}
        >
          Spara
        </button>
        <button className="secondary" onClick={() => setOpen(false)}>
          Stäng
        </button>
      </div>
      {count > 0 && <p className="hint">{count} rader sparade. Spara en tom ruta för att ta bort dem.</p>}
    </div>
  );
}

/** Namnfält för alla i ett lag som delar telefon. Sparas när man lämnar fältet. */
function PlayerNames({ team, members, send }: { team: View["teams"][number]; members: string[]; send: (a: Action) => void }) {
  const size = Math.min(4, Math.max(team.size ?? 1, members.length, 1));
  const initial = Array.from({ length: size }, (_, i) => team.names?.[i] ?? (i === 0 ? (members[0] ?? "") : ""));
  const [names, setNames] = useState(initial);
  useEffect(() => setNames(initial), [size, (team.names ?? []).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (next: string[]) => send({ type: "setPlayerNames", teamId: team.id, names: next });
  return (
    <div className="player-names">
      {names.map((n, i) => (
        <input
          key={i}
          value={n}
          maxLength={20}
          placeholder={`Spelare ${i + 1}`}
          onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
          onBlur={() => save(names)}
          autoComplete="off"
        />
      ))}
    </div>
  );
}
