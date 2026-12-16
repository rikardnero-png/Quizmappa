import { useEffect, useState } from "react";
import type { MapPin, NearView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { km, WorldMap, type MapMarker } from "./WorldMap";

export function NearView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me?.teamId ?? null;
  const iAmCaptain = !!myTeam && ctx.amCaptainOf(myTeam);
  const [draft, setDraft] = useState<MapPin | null>(null);

  // Ny plats: börja om med en tom nål.
  useEffect(() => setDraft(null), [r.index]);

  const winsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {r.wins[t.id] ?? 0}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    const w = r.roundWinners ?? [];
    return (
      <section>
        <h2 className="title">Närmast vinner</h2>
        {winsRow}
        <div className="reveal">
          <p className="answer-reveal">
            {w.length ? (
              <>
                <strong>{w.map(ctx.teamName).join(" och ")}</strong> vann flest platser (+3)
              </>
            ) : (
              "Ingen vann någon plats."
            )}
          </p>
          <HostSkip ctx={ctx} />
        </div>
      </section>
    );
  }

  const markers: MapMarker[] = [];
  if (r.step === "place") {
    const mine = r.myPin ?? draft;
    if (mine && myTeam) markers.push({ pin: mine, color: ctx.teamColor(myTeam), kind: "pin" });
  } else if (r.result) {
    for (const [id, p] of Object.entries(r.result.pins)) {
      if (p) markers.push({ pin: p.pin, color: ctx.teamColor(id), kind: "pin", label: km(p.km) });
    }
    markers.push({ pin: r.result.target, color: "#fff", kind: "target" });
  }
  const fitTo = r.result ? [r.result.target, ...Object.values(r.result.pins).flatMap((p) => (p ? [p.pin] : []))] : undefined;
  const locked = !!r.myPin;

  return (
    <section>
      <h2 className="title">Närmast vinner</h2>
      <p className="hint">
        Plats {r.index + 1} av {r.total}
      </p>
      <p className="question near-place">
        {r.place.name}
        {r.place.hint && <small> ({r.place.hint})</small>}
      </p>
      <WorldMap
        markers={markers}
        fitTo={fitTo}
        onTap={r.step === "place" && iAmCaptain && !locked ? setDraft : undefined}
      />
      {r.step === "place" && (
        <>
          {iAmCaptain && !locked && (
            <>
              <p className="hint">Dra för att snurra jordgloben, nyp eller tryck + för att zooma. Tryck där ni tror att platsen ligger.</p>
              <button className="primary big sticky" disabled={!draft} onClick={() => draft && send({ type: "mapPin", ...draft })}>
                {draft ? "Lås nålen" : "Tryck på kartan först"}
              </button>
            </>
          )}
          {iAmCaptain && locked && <p className="feed correct">Nålen är låst. Väntar på de andra lagen…</p>}
          {!iAmCaptain && myTeam && (
            <p className="hint">{ctx.captainName(myTeam)} sätter nålen för ert lag. Hjälp till att peka!</p>
          )}
          <ul className="near-status">
            {view.teams.map((t) => (
              <li key={t.id} style={{ borderColor: t.color }}>
                {t.name}: {r.placed[t.id] ? "✓ klar" : "letar…"}
              </li>
            ))}
          </ul>
        </>
      )}
      {r.step === "result" && r.result && (
        <div className="reveal">
          <ul className="results">
            {view.teams
              .map((t) => ({ t, p: r.result!.pins[t.id] }))
              .sort((a, b) => (a.p?.km ?? Infinity) - (b.p?.km ?? Infinity))
              .map(({ t, p }) => (
                <li key={t.id} className={r.result!.winners.includes(t.id) ? "correct" : ""} style={{ borderColor: t.color }}>
                  <span>{t.name}</span>
                  <strong>{p ? km(p.km) : "ingen nål"}</strong>
                  {r.result!.winners.includes(t.id) && <span> 🏆</span>}
                </li>
              ))}
          </ul>
          {winsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa plats" : "Fortsätt"} />
        </div>
      )}
    </section>
  );
}
