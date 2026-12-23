import { useEffect, useState, type ReactNode } from "react";
import type { MapPin, NearView as R, TripImage } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { km, WorldMap, type MapMarker } from "./WorldMap";
import { AnswerCue } from "./common";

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
                  <span className="given">
                    {r.wins[t.id] ?? 0} placeringspoäng
                    {r.flagHits && ` · ${r.flagHits[t.id] ?? 0} flaggor rätt`}
                  </span>
                  <strong>+{r.roundPoints?.[t.id] ?? 0}</strong>
                </li>
              ))}
          </ul>
          <HostSkip ctx={ctx} />
        </div>
      </section>
    );
  }

  if (r.flags) return <FlagStep ctx={ctx} r={r} winsRow={winsRow} />;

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
      {r.place.type === "sight" && r.place.image && <SightPhoto key={r.index} src={r.place.image} credit={r.place.credit} />}
      {r.place.name && (
        <p className="question near-place">
          {r.place.name}
          {r.place.hint && <small> ({r.place.hint})</small>}
        </p>
      )}
      {r.step === "place" && iAmCaptain && !locked && <AnswerCue key={r.index} label="Sätt ut nålen!" />}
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

/** Fotot på sevärdheten: hela bilden syns (inget beskärs), tryck för helskärm. */
function SightPhoto({ src, credit }: { src: string; credit?: TripImage }) {
  const [big, setBig] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <figure className={`near-photo${loaded ? " loaded" : ""}`}>
        <button type="button" className="near-photo-btn" onClick={() => loaded && setBig(true)} aria-label="Visa bilden större">
          {loaded && <img className="near-photo-bg" src={src} alt="" aria-hidden />}
          <img className="near-photo-main" src={src} alt="" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
          {!loaded && <span className="near-photo-wait">{failed ? "Bilden kunde inte laddas" : "Laddar bilden…"}</span>}
          {loaded && <span className="near-photo-zoom">⤢ Tryck för större bild</span>}
        </button>
        {credit && <PhotoCredit credit={credit} />}
      </figure>
      {big && (
        <div className="photo-lightbox" onClick={() => setBig(false)} role="dialog" aria-label="Bilden i helskärm">
          <img src={src} alt="" />
          <p>Tryck var som helst för att stänga</p>
        </div>
      )}
    </>
  );
}

function PhotoCredit({ credit }: { credit: TripImage }) {
  return (
    <figcaption>
      Foto: {credit.credit}, {credit.license},{" "}
      <a href={credit.source} target="_blank" rel="noreferrer">
        Wikimedia Commons
      </a>
    </figcaption>
  );
}

/** Sista frågan: tre flaggor på en gång, en nål per flagga. */
function FlagStep({ ctx, r, winsRow }: { ctx: Ctx; r: R; winsRow: ReactNode }) {
  const { view, send } = ctx;
  const flags = r.flags ?? [];
  const myTeam = view.me?.teamId ?? null;
  const iAmCaptain = !!myTeam && ctx.amCaptainOf(myTeam);
  const locked = !!r.myFlagPins;
  const [drafts, setDrafts] = useState<(MapPin | null)[]>(() => flags.map(() => null));
  const [active, setActive] = useState(0);

  const place = (p: MapPin) => {
    const next = drafts.slice();
    next[active] = p;
    setDrafts(next);
    // Hoppa vidare till nästa flagga som saknar nål.
    const free = next.findIndex((d, k) => !d && k !== active);
    if (free >= 0) setActive(free);
  };

  const markers: MapMarker[] = [];
  let fitTo: MapPin[] | undefined;
  const res = r.flagResult;
  if (r.step === "place") {
    const mine = r.myFlagPins ?? drafts;
    if (myTeam) mine.forEach((p, k) => p && markers.push({ pin: p, color: ctx.teamColor(myTeam), kind: "pin", label: String(k + 1) }));
  } else if (res) {
    res.targets.forEach((t, k) => markers.push({ pin: t, color: "#fff", kind: "target", group: k, label: flags[k]?.flag }));
    for (const [id, ps] of Object.entries(res.pins)) {
      ps.forEach((p, k) => p && markers.push({ pin: p.pin, color: ctx.teamColor(id), kind: "pin", group: k, label: `${k + 1}${p.inCountry ? "✓" : "✗"}` }));
    }
    fitTo = [...res.targets, ...Object.values(res.pins).flatMap((ps) => ps.flatMap((p) => (p ? [p.pin] : [])))];
  }
  const count = drafts.filter(Boolean).length;

  return (
    <section>
      <h2 className="title">Närmast vinner</h2>
      <p className="hint">
        Fråga {r.index + 1} av {r.total} · Sista frågan: tre flaggor! Sätt en nål i varje land, 1 poäng per rätt land.
      </p>
      <div className="flag-chips">
        {flags.map((f, k) => {
          const has = r.step === "place" ? !!(r.myFlagPins ?? drafts)[k] : false;
          return (
            <button
              key={k}
              type="button"
              className={`flag-chip${r.step === "place" && iAmCaptain && !locked && k === active ? " active" : ""}${has ? " set" : ""}`}
              onClick={() => setActive(k)}
              disabled={r.step !== "place" || !iAmCaptain || locked}
            >
              <span className="flag-chip-num">{k + 1}</span>
              <span className="flag-chip-flag">{f.flag}</span>
              {f.name && <span className="flag-chip-name">{f.name}</span>}
              {has && <span className="flag-chip-ok">📍</span>}
            </button>
          );
        })}
      </div>
      {r.step === "place" && iAmCaptain && !locked && <AnswerCue label="Sätt ut nålarna!" />}
      <WorldMap markers={markers} fitTo={fitTo} onTap={r.step === "place" && iAmCaptain && !locked ? place : undefined} />
      {r.step === "place" && (
        <>
          {iAmCaptain && !locked && (
            <>
              <p className="hint">
                Välj en flagga och tryck sedan på landet. Nålen för flagga {active + 1} {drafts[active] ? "flyttas" : "sätts"} där du trycker.
              </p>
              <button
                className="primary big sticky"
                disabled={count === 0}
                onClick={() => send({ type: "mapFlagPins", pins: drafts })}
              >
                {count === 0 ? "Sätt nålarna först" : count < flags.length ? `Lås ${count} av ${flags.length} nålar` : "Lås nålarna"}
              </button>
            </>
          )}
          {iAmCaptain && locked && <p className="feed correct">Nålarna är låsta. Väntar på de andra lagen…</p>}
          {!iAmCaptain && myTeam && (
            <p className="hint">{ctx.captainName(myTeam)} sätter nålarna för ert lag. Hjälp till att peka!</p>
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
      {r.step === "result" && res && (
        <div className="reveal">
          <ul className="results">
            {view.teams
              .slice()
              .sort((a, b) => (res.hits[b.id] ?? 0) - (res.hits[a.id] ?? 0))
              .map((t) => (
                <li key={t.id} style={{ borderColor: t.color }}>
                  <span>{t.name}</span>
                  <strong>
                    {flags.map((f, k) => {
                      const p = res.pins[t.id]?.[k];
                      return (
                        <span key={k} className="flag-res">
                          {f.flag}
                          {p ? (p.inCountry ? "✓" : "✗") : "–"}
                        </span>
                      );
                    })}
                  </strong>
                  <span className="given">+{res.hits[t.id] ?? 0}</span>
                </li>
              ))}
          </ul>
          {winsRow}
          <HostSkip ctx={ctx} label="Fortsätt" />
        </div>
      )}
    </section>
  );
}
