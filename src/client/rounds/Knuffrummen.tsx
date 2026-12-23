import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cornered, delta, isOpen, loadRoom, pathTo, replay, step, type Dir, type PushRoom } from "../../shared/push";
import type { PushView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { drawRoom, layout } from "../pushDraw";
import { sound } from "../sound";
import { TeamDot } from "./common";
import "../knuffrummen.css";

const STEP_MS = 100;
/** Så ofta skickas dragen till servern, så att laget ser rummet live. */
const SYNC_MS = 800;

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function PushView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view } = ctx;
  const myTeam = view.me!.teamId!;
  const captain = ctx.amCaptainOf(myTeam);
  const color = ctx.teamColor(myTeam);

  if (r.step === "count") {
    return (
      <section className="push">
        <Progress ctx={ctx} r={r} />
        <CountDown />
        <p className="hint">{captain ? "Du styr. Dra fingret dit du vill gå." : `${ctx.captainName(myTeam)} styr. Hjälp till att hitta vägen!`}</p>
      </section>
    );
  }
  if (r.step === "done") return <Done ctx={ctx} r={r} color={color} />;

  const firstOut = view.teams.find((t) => (r.at[t.id]?.length ?? 0) >= r.total);
  return (
    <section className="push">
      <Progress ctx={ctx} r={r} />
      {firstOut && firstOut.id !== myTeam && r.room && <p className="push-alert">{firstOut.name} är ute! Skynda er.</p>}
      {!r.room ? (
        <>
          <p className="answer-reveal">
            Ni är ute!<strong>{clock(r.at[myTeam].at(-1)!)}</strong>
          </p>
          <p className="hint">Väntar på de andra lagen. De har högst 30 sekunder på sig.</p>
        </>
      ) : captain ? (
        <Steer key={r.room.index} ctx={ctx} room={r.room} color={color} />
      ) : (
        <>
          <Board rows={r.room.rows} moves={r.room.moves} color={color} />
          <p className="hint">{ctx.captainName(myTeam)} styr. Säg vad ni ser!</p>
        </>
      )}
    </section>
  );
}

/** Tre små fält per lag som fylls när ett rum är klart. */
function Progress({ ctx, r }: { ctx: Ctx; r: R }) {
  return (
    <ul className="push-progress">
      {ctx.view.teams.map((t) => {
        const done = r.at[t.id]?.length ?? 0;
        return (
          <li key={t.id} aria-label={`${t.name}: ${done} av ${r.total} rum klara`}>
            <TeamDot color={t.color} />
            {Array.from({ length: r.total }, (_, i) => (
              <i key={i} style={i < done ? { background: t.color } : undefined} />
            ))}
          </li>
        );
      })}
    </ul>
  );
}

function CountDown() {
  const [n, setN] = useState(3);
  useEffect(() => {
    const t = setInterval(() => setN((x) => Math.max(1, x - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return <p className="push-count">{n}</p>;
}

/** Kaptenens rum: styrning, ångra och börja om. */
function Steer({ ctx, room, color }: { ctx: Ctx; room: NonNullable<R["room"]>; color: string }) {
  const { send } = ctx;
  // Börjar från serverns drag, så att en ny kapten eller en omladdad sida tar vid där laget är.
  const [moves, setMoves] = useState(room.moves);
  const [bump, setBump] = useState<{ dir: Dir } | null>(null);
  /** Dragen före varje Börja om, så att även det går att ångra. */
  const resets = useRef<string[]>([]);
  const state = useMemo(() => replay(room.rows, moves) ?? loadRoom(room.rows), [room.rows, moves]);

  const latest = useRef({ moves, server: room.moves, state });
  latest.current = { moves, server: room.moves, state };
  const shown = useRef(moves.length);

  const sync = useCallback(() => {
    const { moves, server } = latest.current;
    if (moves !== server) send({ type: "pushMoves", room: room.index, moves });
  }, [send, room.index]);

  useEffect(() => {
    // Ett löst rum skickas först när nålen har gått ut genom dörren.
    const t = setInterval(() => {
      if (!latest.current.state.out) sync();
    }, SYNC_MS);
    return () => clearInterval(t);
  }, [sync]);

  const go = useCallback((dirs: string) => {
    const { moves, state } = latest.current;
    // Vänta in animationen, annars springer nålen vidare efter att fingret släppt.
    if (state.out || moves.length - shown.current > 2) return;
    const next: PushRoom = { ...state, boxes: state.boxes.slice() };
    let done = "";
    for (const d of dirs) {
      const wasOpen = isOpen(next);
      const result = step(next, d as Dir);
      if (!result) {
        sound.bump();
        setBump({ dir: d as Dir });
        break;
      }
      done += d;
      if (result === "push") {
        if (!wasOpen && isOpen(next)) sound.right();
        else sound.push(next.goals.includes(next.pin + delta(next, d as Dir)));
      }
    }
    if (!done) return;
    latest.current = { ...latest.current, moves: moves + done, state: next };
    setMoves(moves + done);
  }, []);

  const undo = () => {
    if (moves) setMoves(moves.slice(0, -1));
    else if (resets.current.length) setMoves(resets.current.pop()!);
  };
  const reset = () => {
    if (!moves || state.out) return;
    resets.current.push(moves);
    setMoves("");
  };

  useEffect(() => {
    const keys: Record<string, Dir> = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r" };
    const onKey = (e: KeyboardEvent) => {
      const d = keys[e.key];
      if (!d) return;
      e.preventDefault();
      go(d);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const stuck = state.boxes.some((b) => cornered(state, b));
  return (
    <>
      <Board
        rows={room.rows}
        moves={moves}
        color={color}
        bump={bump}
        onGo={go}
        room={state}
        onShown={(n) => {
          shown.current = n;
          if (n === latest.current.moves.length && latest.current.state.out) sync();
        }}
      />
      <p className="hint push-hint" role="status">
        {isOpen(state)
          ? "Dörren är öppen. Ut!"
          : stuck
            ? "En väska sitter fast i ett hörn. Ångra eller börja om."
            : `Rum ${room.index + 1}. Dra fingret dit du vill gå, eller tryck på en ruta.`}
      </p>
      <div className="choice">
        <button className="secondary" onClick={undo} disabled={state.out || (!moves && !resets.current.length)}>
          Ångra
        </button>
        <button className="secondary" onClick={reset} disabled={state.out || !moves}>
          Börja om
        </button>
      </div>
    </>
  );
}

/**
 * Rummet. Visar dragen steg för steg i takt med att `moves` växer, och hoppar
 * direkt till rätt läge när någon ångrat eller börjat om.
 */
function Board({
  rows,
  moves,
  color,
  bump,
  room,
  onGo,
  onShown,
  stepMs = STEP_MS,
}: {
  rows: string[];
  moves: string;
  color: string;
  bump?: { dir: Dir } | null;
  /** Läget efter alla drag. Behövs bara för den som styr. */
  room?: PushRoom;
  onGo?: (dirs: string) => void;
  onShown?: (count: number) => void;
  stepMs?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const props = useRef({ moves, color, onShown, stepMs });
  props.current = { moves, color, onShown, stepMs };
  const bumped = useRef<{ dir: Dir; at: number } | null>(null);
  useEffect(() => {
    if (bump) bumped.current = { dir: bump.dir, at: performance.now() };
  }, [bump]);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = props.current.moves;
    let room = replay(rows, shown) ?? loadRoom(rows);
    let anim: { from: { pin: number; boxes: number[] }; at: number; ms: number } | null = null;
    let frame = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const { moves, color, onShown, stepMs } = props.current;
      if (anim && now - anim.at >= anim.ms) {
        anim = null;
        onShown?.(shown.length);
      }
      if (!moves.startsWith(shown)) {
        shown = moves;
        room = replay(rows, moves) ?? loadRoom(rows);
        anim = null;
        onShown?.(shown.length);
      } else if (!anim && moves.length > shown.length) {
        const from = { pin: room.pin, boxes: room.boxes.slice() };
        step(room, moves[shown.length] as Dir);
        shown = moves.slice(0, shown.length + 1);
        // Lagkamraterna får dragen i klump: spela upp dem lite fortare för att hinna ikapp.
        anim = { from, at: now, ms: moves.length - shown.length > 8 ? stepMs / 2 : stepMs };
      }
      const b = bumped.current;
      const since = b ? now - b.at : Infinity;
      if (b && since < 180) room.dir = b.dir;
      const ratio = Math.min(2, devicePixelRatio || 1);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
        el.width = Math.round(w * ratio);
        el.height = Math.round(h * ratio);
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawRoom(g, w, h, {
        room,
        from: anim?.from,
        progress: anim ? Math.min(1, (now - anim.at) / anim.ms) : 1,
        shake: since < 180 && !calm ? Math.sin(since / 14) * 3 : 0,
        color,
        now,
        calm,
      });
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [rows]);

  // Dra för att gå steg för steg, eller tryck på en ruta för att gå dit.
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const cellSize = () => (room && canvas.current ? layout(canvas.current.clientWidth, canvas.current.clientHeight, room).s : 40);
  const tap = (clientX: number, clientY: number) => {
    if (!room || !onGo) return;
    const rect = canvas.current!.getBoundingClientRect();
    const l = layout(rect.width, rect.height, room);
    const x = Math.floor((clientX - rect.left - l.x) / l.s);
    const y = Math.floor((clientY - rect.top - l.y) / l.s);
    if (x < 0 || y < 0 || x >= room.w || y >= room.h) return;
    const cell = y * room.w + x;
    const next = (["u", "d", "l", "r"] as Dir[]).find((d) => room.pin + delta(room, d) === cell);
    const path = next ?? pathTo(room, cell);
    if (path) onGo(path);
  };

  return (
    <canvas
      ref={canvas}
      className={`push-board ${onGo ? "steer" : ""}`}
      role="img"
      aria-label="Rummet sett uppifrån"
      onPointerDown={(e) => {
        if (!onGo) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < (d.moved ? Math.max(30, cellSize() * 0.8) : 22)) return;
        onGo?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u");
        drag.current = { id: d.id, x: e.clientX, y: e.clientY, moved: true };
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (d && d.id === e.pointerId && !d.moved) tap(e.clientX, e.clientY);
      }}
      onPointerCancel={() => (drag.current = null)}
    />
  );
}

function Done({ ctx, r, color }: { ctx: Ctx; r: R; color: string }) {
  const { view } = ctx;
  const [solution, setSolution] = useState(false);
  const last = (id: string) => r.at[id]?.at(-1) ?? 0;
  const order = [...view.teams].sort((a, b) => r.at[b.id].length - r.at[a.id].length || last(a.id) - last(b.id));
  const best = r.at[order[0].id].length;
  return (
    <section className="push">
      <h2 className="title">{!best ? "Ingen kom ut" : `${order[0].name} ${best >= r.total ? "kom ut först" : "kom längst"}`}</h2>
      <ul className="results">
        {order.map((t) => {
          const done = r.at[t.id].length;
          return (
            <li key={t.id} style={{ borderColor: t.color }}>
              <span className="name">{t.name}</span>
              <span className="given">
                {done >= r.total ? `ute på ${clock(last(t.id))}` : `${done} av ${r.total} rum`}
              </span>
              <span className={r.placement?.[t.id] ? "ok" : "muted"}>+{r.placement?.[t.id] ?? 0}</span>
            </li>
          );
        })}
      </ul>
      {r.room &&
        r.solution &&
        (solution ? (
          <Solution rows={r.room.rows} solution={r.solution} color={color} />
        ) : (
          <button className="secondary" onClick={() => setSolution(true)}>
            Visa lösningen på rum {r.room.index + 1}
          </button>
        ))}
      <HostSkip ctx={ctx} />
    </section>
  );
}

/** Börjar från rummets start och går sedan hela vägen ut. */
function Solution({ rows, solution, color }: { rows: string[]; solution: string; color: string }) {
  const [moves, setMoves] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setMoves(solution), 500);
    return () => clearTimeout(t);
  }, [solution]);
  return <Board rows={rows} moves={moves} color={color} stepMs={220} />;
}
