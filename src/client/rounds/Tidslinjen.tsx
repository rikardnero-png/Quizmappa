import { useEffect, useState } from "react";
import type { RoundView } from "../../shared/types";
import { formatYear, HostSkip, type Ctx } from "../GameScreen";
import { TeamDot } from "./common";

type R = Extract<RoundView, { kind: "tidslinjen" }>;

export function TidslinjenView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const t = myTeam ? r.teams[myTeam] : undefined;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => setSelected(null), [r.index, r.step]);

  const canPlace = r.step === "place" && t?.status === "active" && !t.placed;
  const shownPlacement = t?.placed ? t.placement : selected;

  return (
    <section>
      <h2 className="title">Tidslinjen</h2>
      {r.step !== "done" && (
        <div className="event-card">
          <span className="muted">
            Händelse {r.index + 1} av {r.total}
          </span>
          <strong>{r.current.text}</strong>
          {r.current.year !== undefined && <span className="year">{formatYear(r.current.year)}</span>}
        </div>
      )}

      {t && r.step === "decide" && t.last && (
        <p className={`feed ${t.last === "correct" ? "correct" : "wrong"}`}>
          {t.last === "correct" ? "Rätt placerat!" : "Fel! Omgångens kort försvann."}
        </p>
      )}

      {t && r.step === "decide" && t.status === "active" && !t.decided && (
        captain ? (
          <div className="choice">
            <button className="primary" onClick={() => send({ type: "timelineDecide", cont: true })}>
              Ta ett kort till
            </button>
            <button className="secondary" onClick={() => send({ type: "timelineDecide", cont: false })}>
              Stanna med {t.roundCards} p
            </button>
          </div>
        ) : (
          <p className="hint">{ctx.captainName(myTeam!)} väljer: ett kort till eller stanna?</p>
        )
      )}
      {t && r.step === "decide" && t.decided && <p className="hint">Ni chansar vidare. Väntar på de andra lagen…</p>}
      {t && t.status === "stopped" && r.step !== "done" && <p className="hint">Ni stannade med {t.roundCards} poäng.</p>}
      {t && t.status === "busted" && r.step !== "done" && <p className="hint">Ni är ute ur den här omgången.</p>}
      {r.step === "place" && t?.placed && <p className="hint">Placering låst. Väntar på de andra lagen…</p>}
      {canPlace && !captain && <p className="hint">Diskutera var den hör hemma. {ctx.captainName(myTeam!)} placerar.</p>}

      {t && (
        <div className="timeline">
          <div className="tl-end">↑ Tidigare</div>
          <Slot
            index={0}
            label={slotLabel(t.timeline, 0)}
            active={canPlace && captain}
            chosen={shownPlacement === 0}
            onPick={setSelected}
          />
          {t.timeline.map((c, i) => (
            <div key={c.id}>
              <div className={`tl-card ${c.isNew ? "new" : ""}`}>
                <span className="year">{formatYear(c.year)}</span>
                <span>{c.text}</span>
              </div>
              <Slot
                index={i + 1}
                label={slotLabel(t.timeline, i + 1)}
                active={canPlace && captain}
                chosen={shownPlacement === i + 1}
                onPick={setSelected}
              />
            </div>
          ))}
          <div className="tl-end">↓ Senare</div>
        </div>
      )}
      {canPlace && captain && (
        <button
          className="primary big sticky"
          disabled={selected === null}
          onClick={() => selected !== null && send({ type: "timelinePlace", position: selected })}
        >
          {selected === null ? "Välj en plats i tidslinjen" : `Lås: ${slotLabel(t!.timeline, selected)}`}
        </button>
      )}

      <ul className="status-list">
        {view.teams
          .filter((x) => x.id !== myTeam)
          .map((x) => {
            const o = r.teams[x.id];
            if (!o) return null;
            const label =
              o.status === "busted"
                ? "ute"
                : o.status === "stopped" || o.status === "finished"
                  ? `klara med ${o.roundCards} p`
                  : r.step === "place"
                    ? o.placed
                      ? "har placerat"
                      : "funderar…"
                    : `${o.roundCards} kort i omgången`;
            return (
              <li key={x.id}>
                <TeamDot color={x.color} /> {x.name}: {label}
              </li>
            );
          })}
      </ul>

      {r.step === "done" && (
        <div className="reveal">
          <ul className="results">
            {view.teams.map((x) => (
              <li key={x.id} style={{ borderColor: x.color }}>
                <span className="name">{x.name}</span>
                <strong>+{r.teams[x.id]?.roundCards ?? 0}</strong>
              </li>
            ))}
          </ul>
          <HostSkip ctx={ctx} />
        </div>
      )}
    </section>
  );
}

/** Text på platsknappen, så att det syns om händelsen hamnar före, mellan eller efter korten. */
function slotLabel(cards: { year: number }[], index: number): string {
  const before = cards[index - 1];
  const after = cards[index];
  if (!before && after) return `Före ${formatYear(after.year)}`;
  if (before && !after) return `Efter ${formatYear(before.year)}`;
  return `Mellan ${formatYear(before.year)} och ${formatYear(after.year)}`;
}

function Slot({
  index,
  label,
  active,
  chosen,
  onPick,
}: {
  index: number;
  label: string;
  active: boolean;
  chosen: boolean;
  onPick: (i: number) => void;
}) {
  if (!active && !chosen) return <div className="slot-gap" />;
  return (
    <button className={`slot ${chosen ? "chosen" : ""}`} disabled={!active} onClick={() => onPick(index)}>
      {chosen ? `✓ ${label}` : `+ ${label}`}
    </button>
  );
}
