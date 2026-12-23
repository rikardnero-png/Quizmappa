import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MAPS, type Booster, type Phase, type RoomEvent, type TagEvent } from "../../shared/tag";
import type { TagView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { sound } from "../sound";
import { tagListeners } from "../useGame";
import { TeamDot } from "./common";
import "./datten.css";
import { TagEngine } from "./tagEngine";

const BOOSTER: Record<Booster, { name: string; text?: string }> = {
  fart: { name: "Superfart" },
  spoke: { name: "Spöke", text: "Kan inte dattas" },
  byt: { name: "Platsbyte" },
  banan: { name: "Bananskal" },
  puls: { name: "Tryckvåg" },
  snurr: { name: "Snurrigt", text: "Alla andra styr åt fel håll" },
};
const EVENT: Record<RoomEvent, { name: string; text: string }> = {
  morkt: { name: "Lampan slocknar", text: "Du ser bara nära dig" },
  is: { name: "Halt golv", text: "Svårt att stanna" },
  vind: { name: "Fönstret blåser upp", text: "Vinden knuffar alla" },
};

export function TagView({ ctx, r }: { ctx: Ctx; r: R }) {
  if (r.step === "ready") return <Ready ctx={ctx} r={r} />;
  if (r.step === "run") return createPortal(<Run key={r.startAt} ctx={ctx} r={r} />, document.body);
  return <Done ctx={ctx} r={r} />;
}

function runnerName(ctx: Ctx, r: R, teamId: string): string {
  return teamId in r.shared ? ctx.slotName(teamId, r.shared[teamId]) : ctx.playerName(r.runners[teamId]);
}

/** Lagets ställning: vunna rundor med två lag, annars poäng. */
function total(r: R, teamId: string): string {
  const n = r.totals[teamId];
  return r.order.length === 2 ? `${n} ${n === 1 ? "vinst" : "vinster"}` : `${n} p`;
}

function Ready({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const team = me.teamId;
  const iRun = !!team && r.runners[team] === me.id;
  const iReady = !!team && r.ready.includes(team);
  const last = r.placings.at(-1);
  return (
    <section>
      <h2 className="title">Datten</h2>
      {last && <p className="answer-reveal">{ctx.teamName(last[0])} vann rundan!</p>}
      <p className="hint">
        {r.order.length === 2 ? `Runda ${r.heat + 1}, bäst av ${r.heats}` : `Runda ${r.heat + 1} av ${r.heats}`} · {MAPS[r.map].name}
      </p>
      <ul className="tag-lineup">
        {r.order.map((id) => (
          <li key={id}>
            <TeamDot color={ctx.teamColor(id)} />
            <span>
              <strong>{runnerName(ctx, r, id)}</strong>
              <small>{ctx.teamName(id)}</small>
            </span>
            {last && <b>{total(r, id)}</b>}
            <em>{r.ready.includes(id) ? "redo" : "väntar"}</em>
          </li>
        ))}
      </ul>
      {iRun && !iReady ? (
        <>
          <p className="pass-phone">
            {team in r.shared ? `Ge telefonen till ${runnerName(ctx, r, team)}. Tryck Redo när ni har bytt.` : "Det är du som springer nu!"}
          </p>
          <button className="primary big" onClick={() => send({ type: "tagReady" })}>
            Jag är redo
          </button>
        </>
      ) : (
        <>
          {team && r.runners[team] && (
            <p className="locked">{iRun ? "Redo! Väntar på de andra…" : `${runnerName(ctx, r, team)} springer för ert lag. Du får se rundan här.`}</p>
          )}
          <HostSkip ctx={ctx} label="Starta rundan" />
        </>
      )}
    </section>
  );
}

interface Note {
  color: string;
  title: string;
  text?: string;
}

function Run({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const team = view.me!.teamId;
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const time = useRef<HTMLParagraphElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [room, setRoom] = useState<{ it: number; out: string; phase: Phase; count: number }>({ it: -1, out: "", phase: "ready", count: 0 });
  // Löparen avgörs när vyn öppnas. Alla andra tittar på.
  const [me] = useState(() => r.order.findIndex((id) => id === team && r.runners[id] === view.me!.id));
  const out = me >= 0 && room.out[me] === "1";

  useEffect(() => {
    const name = (i: number) => runnerName(ctx, r, r.order[i]);
    const color = (i: number) => ctx.teamColor(r.order[i]);
    const describe = (e: TagEvent): Note | null => {
      if (e.k === "it") {
        const by = e.from === undefined ? null : e.from === me ? "Du" : name(e.from);
        if (e.id === me) return { color: color(me), title: by ? `${by} dattade dig!` : "Du har datten!", text: "Jaga!" };
        return { color: color(e.id), title: by ? `${by} dattade ${name(e.id)}` : `${name(e.id)} har datten` };
      }
      if (e.k === "boom") return { color: color(e.id), title: e.id === me ? "Du åkte ut" : `${name(e.id)} åkte ut` };
      if (e.k === "event") return { color: "#f4f3ff", title: EVENT[e.e].name, text: EVENT[e.e].text };
      if (e.k === "box") return { color: "#b9e07a", title: e.id === me ? BOOSTER[e.b].name : `${name(e.id)}: ${BOOSTER[e.b].name}`, text: BOOSTER[e.b].text };
      return null;
    };
    let beat = 0;
    const engine = new TagEngine(canvas.current!, hud.current!, {
      me,
      colors: r.order.map((id) => ctx.teamColor(id)),
      onInput: (n, x, y) => send({ type: "tagInput", n, x, y }),
      onEvent: (e) => {
        const next = describe(e);
        if (next) setNote(next);
      },
      onFrame: (snap, fuse, stale) => {
        const left = Math.ceil(fuse);
        time.current!.textContent = String(left);
        time.current!.classList.toggle("hot", left <= 5);
        if (snap.phase === "play" && left <= 5 && left !== beat) sound.tick(left <= 1);
        beat = left;
        const p = me >= 0 ? snap.p[me].slice(9) : [];
        // Samma ordning som TIMERS i tag.ts: fart, spöke, snurrig, halka, stilla, skyddad.
        const active = snap.phase === "play" ? ["Superfart", "Spöke", "Omvänd styrning", "", "Datten sätter sig", ""].filter((n, i) => n && p[i] > 0) : [];
        status.current!.textContent = stale ? "Tappade anslutningen, försöker igen…" : active.join(" · ");
        const next = { it: snap.it, out: snap.p.map((row) => (row[8] & 4 ? "1" : "0")).join(""), phase: snap.phase, count: snap.phase === "ready" ? Math.ceil(snap.left) : 0 };
        setRoom((old) => (old.it === next.it && old.out === next.out && old.phase === next.phase && old.count === next.count ? old : next));
      },
    });
    const receive = (s: Parameters<TagEngine["receive"]>[0]) => engine.receive(s);
    tagListeners.add(receive);
    document.documentElement.classList.add("tag-running");
    return () => {
      engine.stop();
      tagListeners.delete(receive);
      document.documentElement.classList.remove("tag-running");
    };
    // Motorn startas en gång per runda. Allt som händer kommer via tagListeners.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1700);
    return () => clearTimeout(t);
  }, [note]);

  const hint =
    room.phase === "ready"
      ? me >= 0
        ? "Dra med tummen för att springa"
        : `${team && r.runners[team] ? runnerName(ctx, r, team) : "De andra"} springer. Heja!`
      : out && room.phase !== "over"
        ? "Du är ute och tittar på"
        : "";

  return (
    <div className="tag-stage">
      <canvas ref={canvas} aria-label={`Datten i ${MAPS[r.map].name}`} />
      <div className="tag-hud" ref={hud}>
        <ul>
          {r.order.map((id, i) => (
            <li key={id} className={`${i === room.it ? "it" : ""} ${room.out[i] === "1" ? "out" : ""}`}>
              <TeamDot color={ctx.teamColor(id)} />
              <span>{runnerName(ctx, r, id)}</span>
              <b>{r.totals[id]}</b>
            </li>
          ))}
        </ul>
        <p className="tag-time" ref={time} />
      </div>
      {room.count > 0 && <p className="tag-count">{room.count > 3 ? "Redo?" : room.count}</p>}
      {note && (
        <p className="tag-note" role="status" style={{ background: note.color }}>
          {note.title}
          {note.text && <small>{note.text}</small>}
        </p>
      )}
      <div className="tag-foot">
        <p ref={status} />
        <p>{hint}</p>
      </div>
    </div>
  );
}

function Done({ ctx, r }: { ctx: Ctx; r: R }) {
  const points = (id: string) => r.points?.[id] ?? 0;
  const sorted = [...r.order].sort((a, b) => points(b) - points(a));
  const winners = sorted.filter((id) => points(id) === points(sorted[0]));
  const place = (id: string) => r.placings.map((order) => `${order.indexOf(id) + 1}:a`).join(" och ");
  return (
    <section>
      <h2 className="title">Datten</h2>
      <p className="answer-reveal">{winners.length > 1 ? "Delad seger!" : `${ctx.teamName(winners[0])} vann!`}</p>
      <ul className="results">
        {sorted.map((id) => (
          <li key={id} style={{ borderColor: ctx.teamColor(id) }}>
            <span className="name">{ctx.teamName(id)}</span>
            <span className="given">{r.order.length === 2 ? total(r, id) : place(id)}</span>
            <strong>+{points(id)}</strong>
          </li>
        ))}
      </ul>
      <HostSkip ctx={ctx} />
    </section>
  );
}
