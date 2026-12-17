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
          {t.name}: {r.wins[t.id] ?? 0} p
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
                <strong>{w.map(ctx.teamName).join(" och ")}</strong> vann omgången!
              </>
            ) : (
              "Ingen fick några poäng."
            )}
          </p>
          <ul className="results">
            {view.teams
              .slice()
              .sort((a, b) => (r.roundPoints?.[b.id] ?? 0) - (r.roundPoints?.[a.id] ?? 0))
              .map((t) => (
                <li key={t.id} style={{ borderColor: t.color }}>
                  <span className="name">{t.name}</span>
                  <span className="given">{r.wins[t.id] ?? 0} placeringspoäng</span>
                  <strong>+{r.roundPoints?.[t.id] ?? 0}</strong>
                </li>
              ))}
          </ul>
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
        Fråga {r.index + 1} av {r.total} ·{" "}
        {r.place.type === "flag" ? "Vilket land? Sätt nålen i landet." : r.place.type === "sight" ? "Var ligger det här?" : "Var ligger platsen?"}
      </p>
      {r.place.type === "flag" && (
        <p className="near-flag" key={r.index}>
          {r.place.flag}
        </p>
      )}
      {r.place.type === "sight" && r.place.image && (
        <figure className="near-photo" key={r.index}>
          <img src={r.place.image} alt="" />
          {r.place.credit && (
            <figcaption>
              Foto: {r.place.credit.credit}, {r.place.credit.license},{" "}
              <a href={r.place.credit.source} target="_blank" rel="noreferrer">
                Wikimedia Commons
              </a>
            </figcaption>
          )}
        </figure>
      )}
      {r.place.name && (
        <p className="question near-place">
          {r.place.name}
          {r.place.hint && <small> ({r.place.hint})</small>}
        </p>
      )}
      <WorldMap
        markers={markers}
        fitTo={fitTo}
        onTap={r.step === "place" && iAmCaptain && !locked ? setDraft : undefined}
      />
      {r.step === "place" && (
        <>
          {iAmCaptain && !locked && (
            <>
              <p className="hint">Dra för att snurra jordgloben, nyp eller tryck + för att zooma. Tryck där ni tror att det ligger.</p>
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
              .sort((a, b) => (a.p?.inCountry ? -1 : 0) - (b.p?.inCountry ? -1 : 0) || (a.p?.km ?? Infinity) - (b.p?.km ?? Infinity))
              .map(({ t, p }) => (
                <li key={t.id} className={r.result!.winners.includes(t.id) ? "correct" : ""} style={{ borderColor: t.color }}>
                  <span>{t.name}</span>
                  <strong>
                    {!p ? "ingen nål" : p.inCountry === undefined ? km(p.km) : p.inCountry ? "rätt land ✓" : `fel land (${km(p.km)} från mitten)`}
                  </strong>
                  {r.result!.winners.includes(t.id) && <span> 🏆</span>}
                  <span className="given">+{r.result!.points[t.id] ?? 0}</span>
                </li>
              ))}
          </ul>
          {winsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa fråga" : "Fortsätt"} />
        </div>
      )}
    </section>
  );
}
