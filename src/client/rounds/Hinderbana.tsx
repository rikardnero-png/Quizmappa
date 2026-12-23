import { useEffect, useRef, useState } from "react";
import type { Sabotage } from "../../shared/hurdle";
import type { HurdleEvent, HurdleView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { sound } from "../sound";
import { jumpListeners, useCountdown } from "../useGame";
import { TeamDot } from "./common";
import "./hinderbana.css";
import { HurdleEngine, type HeldCrate } from "./hurdleEngine";

const SABOTAGE: Record<Sabotage, { name: string; text: string }> = {
  dimma: { name: "Dimma", text: "Du ser bara en bit fram" },
  anka: { name: "Badanka", text: "Ett extra hinder är på väg" },
  omvand: { name: "Omvänd styrning", text: "Du hoppar när du släpper" },
};
const WHY: Record<string, string> = {
  bok: "Du snubblade på bokhögen.",
  penna: "Du sprang rakt in i pennan.",
  klocka: "Du krockade med väckarklockan.",
  hal: "Du ramlade ner i hålet.",
  plan: "Du hoppade in i pappersplanet.",
  anka: "Du snubblade på en badanka.",
};

export function HurdleView({ ctx, r }: { ctx: Ctx; r: R }) {
  if (r.step === "ready") return <Ready ctx={ctx} r={r} />;
  if (r.step === "run") return <Run key={r.startAt} ctx={ctx} r={r} />;
  return <Done ctx={ctx} r={r} />;
}

function runnerName(ctx: Ctx, r: R, teamId: string): string {
  return teamId in r.shared ? ctx.slotName(teamId, r.shared[teamId]) : ctx.playerName(r.runners[teamId]);
}

function Ready({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const team = me.teamId;
  const iRun = !!team && r.runners[team] === me.id;
  const iReady = !!team && r.ready.includes(team);
  const second = r.heat > 0;
  return (
    <section>
      <h2 className="title">Hinderbanan</h2>
      <p className="hint">
        Löpning {r.heat + 1} av {r.heats}
        {second && " · ny bana, och den längsta löpningen räknas"}
      </p>
      <ul className="hurdle-lineup">
        {view.teams.map((t) => (
          <li key={t.id}>
            <TeamDot color={t.color} />
            <span>
              <strong>{runnerName(ctx, r, t.id)}</strong>
              <small>{t.name}</small>
            </span>
            {second && <b>{r.results[t.id]?.at(-1) ?? 0} m</b>}
            <em>{r.ready.includes(t.id) ? "redo" : "väntar"}</em>
          </li>
        ))}
      </ul>
      {iRun && !iReady ? (
        <>
          <p className="pass-phone">
            {team in r.shared ? `Ge telefonen till ${runnerName(ctx, r, team)}. Tryck Redo när ni har bytt.` : "Det är du som springer nu!"}
          </p>
          <button className="primary big" onClick={() => send({ type: "hurdleReady" })}>
            Jag är redo
          </button>
        </>
      ) : (
        <>
          {team && <p className="locked">{iRun ? "Redo! Väntar på de andra…" : `${runnerName(ctx, r, team)} springer för ert lag. Du får se loppet här.`}</p>}
          <HostSkip ctx={ctx} label="Starta löpningen" />
        </>
      )}
    </section>
  );
}

function Run({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const team = me.teamId;
  const canvas = useRef<HTMLCanvasElement>(null);
  const dist = useRef<HTMLElement>(null);
  const engine = useRef<HurdleEngine | null>(null);
  const [bag, setBag] = useState<HeldCrate[]>([]);
  const [note, setNote] = useState<{ color: string; title: string; text: string } | null>(null);
  const [fell, setFell] = useState<{ m: number; why: string | null } | null>(null);
  // Löparen avgörs när vyn öppnas. Den som redan åkt ut tittar på.
  const [running] = useState(() => !!team && r.runners[team] === me.id && !(team in r.out));
  const countdown = useCountdown(r.startAt, ctx.clockOffset) ?? 0;

  useEffect(() => {
    const startAt = r.startAt - ctx.clockOffset;
    const saved = `quizmappa-hinderbana-${view.code}-${r.startAt}`;
    // Laddas sidan om mitt i löpningen är den slut, men längden man hann finns kvar.
    const late = running && Date.now() > startAt + 1500;
    if (late) send({ type: "hurdleOut", metres: Number(sessionStorage.getItem(saved)) || 0 });
    const e = new HurdleEngine(canvas.current!, {
      seed: r.seed,
      easy: r.easy,
      startAt,
      me: running && !late ? team : null,
      teams: view.teams.map((t) => ({ id: t.id, color: t.color })),
      onBag: setBag,
      onHit: (ev) => setNote({ color: ctx.teamColor(ev.from), title: `${SABOTAGE[ev.s].name} från ${ctx.teamName(ev.from)}`, text: SABOTAGE[ev.s].text }),
      onOut: (m, why) => {
        setFell({ m, why });
        setNote(null);
        send({ type: "hurdleOut", metres: m });
      },
      onMetres: (m) => {
        if (dist.current) dist.current.textContent = String(m);
        if (m % 5 === 0) sessionStorage.setItem(saved, String(m));
      },
      onJump: (at, cut) => send({ type: "hurdleJump", at, cut }),
    });
    engine.current = e;
    const onJump = (m: Parameters<HurdleEngine["otherJump"]>[0]) => e.otherJump(m);
    jumpListeners.add(onJump);
    document.documentElement.classList.add("hurdle-running");
    window.scrollTo(0, 0);
    return () => {
      e.stop();
      jumpListeners.delete(onJump);
      document.documentElement.classList.remove("hurdle-running");
    };
    // Motorn startas en gång per löpning. Nya lägen skickas in nedan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => engine.current?.sync(r.events, r.out), [r.events, r.out]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2400);
    return () => clearTimeout(t);
  }, [note]);

  const throwAt = (target: string) => {
    const held = engine.current?.use();
    if (!held) return;
    send({ type: "hurdleSend", crate: held.crate, target });
    sound.send();
    setNote({ color: ctx.teamColor(target), title: `${SABOTAGE[held.s].name} skickad`, text: `Till ${ctx.teamName(target)}` });
  };
  const outNow = !!team && team in r.out;
  const last: HurdleEvent | undefined = r.events.at(-1);
  const active = running && !fell && !outNow;

  return (
    <section className="hurdle">
      <div className="hurdle-view">
        <canvas ref={canvas} aria-label="Hinderbanan" />
        {running && (
          <p className="hurdle-dist">
            <strong ref={dist}>0</strong> m
          </p>
        )}
        {countdown > 0 && <p className="hurdle-count">{Math.ceil(countdown) > 3 ? "Redo?" : Math.ceil(countdown)}</p>}
        {note && (
          <p className="hurdle-note" role="status" style={{ background: note.color }}>
            {note.title}
            <small>{note.text}</small>
          </p>
        )}
      </div>
      {active ? (
        <div className={`hurdle-tray ${bag.length ? "on" : ""}`}>
          <p>
            {bag.length
              ? `${SABOTAGE[bag[0].s].name}${bag.length > 1 ? " (+1 till)" : ""}: vem ska få den?`
              : "Tryck för att hoppa. Ta lådorna för sabotage."}
          </p>
          <div>
            {view.teams
              .filter((t) => t.id !== team)
              .map((t) => (
                <button
                  key={t.id}
                  className={t.id in r.out ? "out" : undefined}
                  style={{ background: t.id in r.out ? undefined : t.color }}
                  disabled={!bag.length || t.id in r.out}
                  onPointerDown={() => throwAt(t.id)}
                  onKeyDown={(e) => e.key === "Enter" && throwAt(t.id)}
                >
                  {t.name}
                  <small>{t.id in r.out ? `ute, ${r.out[t.id]} m` : "springer"}</small>
                </button>
              ))}
          </div>
        </div>
      ) : (
        <div className="hurdle-watch">
          {fell ? (
            <p className="answer-reveal">
              {fell.m} meter! <small>{fell.why ? WHY[fell.why] : "Du klarade hela tiden."}</small>
            </p>
          ) : (
            <p className="hint">{team && !outNow ? `${runnerName(ctx, r, team)} springer för ert lag. Heja!` : "Ni tittar på de andra."}</p>
          )}
          <ul className="hurdle-lineup">
            {view.teams.map((t) => (
              <li key={t.id}>
                <TeamDot color={t.color} />
                <span>
                  <strong>{runnerName(ctx, r, t.id)}</strong>
                </span>
                <em>{t.id in r.out ? `${r.out[t.id]} m` : "springer"}</em>
              </li>
            ))}
          </ul>
          {last && (
            <p className="hint">
              {ctx.teamName(last.from)} skickade {SABOTAGE[last.s].name.toLowerCase()} till {ctx.teamName(last.to)}.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Done({ ctx, r }: { ctx: Ctx; r: R }) {
  const best = (id: string) => Math.max(0, ...(r.results[id] ?? []));
  const sorted = [...ctx.view.teams].sort((a, b) => best(b.id) - best(a.id));
  const winners = sorted.filter((t) => best(t.id) === best(sorted[0].id));
  return (
    <section>
      <h2 className="title">Hinderbanan</h2>
      <p className="answer-reveal">{winners.length > 1 ? "Delad seger!" : `${winners[0].name} kom längst!`}</p>
      <ul className="results">
        {sorted.map((t) => (
          <li key={t.id} style={{ borderColor: t.color }}>
            <span className="name">{t.name}</span>
            <span className="given">{(r.results[t.id] ?? []).map((m) => `${m} m`).join(" och ")}</span>
            <strong>+{r.placement?.[t.id] ?? 0}</strong>
          </li>
        ))}
      </ul>
      <HostSkip ctx={ctx} />
    </section>
  );
}
