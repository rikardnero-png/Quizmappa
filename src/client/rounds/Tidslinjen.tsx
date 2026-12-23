import { Fragment, useEffect, useState } from "react";
import type { RoundView, TimelineResultView } from "../../shared/types";
import { formatYear, HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, AnswerCue, TeamDot } from "./common";

type R = Extract<RoundView, { kind: "tidslinjen" }>;

export function TidslinjenView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const myTeam = view.me!.teamId;
  const t = myTeam ? r.teams[myTeam] : undefined;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => setSelected(null), [r.index, r.step]);

  const canPlace = r.step === "place" && t?.status === "active" && !t.placed;
  const shownPlacement = r.step !== "place" ? null : t?.placed ? t.placement : selected;

  const result = t?.result ?? null;
  // Efter ett fel ligger facit kvar tills omgången är slut. Ett rätt visas tills nästa händelse kommer.
  const missed = result && !result.correct ? result : null;
  const freshResult = result && r.step !== "place" && result.index === r.index ? result : null;
  const shownResult = freshResult ?? missed;

  return (
    <section>
      <h2 className="title">Tidslinjen</h2>
      {r.step !== "done" && !freshResult && (
        <div className="event-card">
          <span className="muted">
            Händelse {r.index + 1} av {r.total}
          </span>
          <strong>{r.current.text}</strong>
          {r.current.year !== undefined && <span className="year">{formatYear(r.current.year)}</span>}
        </div>
      )}

      {shownResult && <Verdict key={shownResult.card.id} res={shownResult} />}

      {t && r.step === "decide" && t.status === "active" && !t.decided && (
        captain ? (
          <AnswerBox label="Er tur! Välj">
            <div className="choice">
              <button className="primary" onClick={() => send({ type: "timelineDecide", cont: true })}>
                Ta ett kort till
              </button>
              <button className="secondary" onClick={() => send({ type: "timelineDecide", cont: false })}>
                Stanna med {t.roundCards} p
              </button>
            </div>
          </AnswerBox>
        ) : (
          <p className="hint">{ctx.captainName(myTeam!)} väljer: ett kort till eller stanna?</p>
        )
      )}
      {t && r.step === "decide" && t.decided && <p className="hint">Ni chansar vidare. Väntar på de andra lagen…</p>}
      {t && t.status === "stopped" && r.step !== "done" && <p className="hint">Ni stannade med {t.roundCards} poäng.</p>}
      {t && t.status === "busted" && r.step !== "done" && <p className="hint">Ni är ute ur den här omgången.</p>}
      {r.step === "place" && t?.status === "active" && t.placed && <p className="hint">Placering låst. Väntar på de andra lagen…</p>}
      {canPlace && !captain && <p className="hint">Diskutera var den hör hemma. {ctx.captainName(myTeam!)} placerar.</p>}

      {canPlace && captain && <AnswerCue key={r.index} label="Er tur! Välj en plats" />}
      {t && missed && <MissedTimeline res={missed} />}
      {t && !missed && (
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
              {freshResult?.card.id === c.id ? (
                <RightCard card={c} />
              ) : (
                <div className={`tl-card ${c.isNew ? "new" : ""}`}>
                  <span className="year">{formatYear(c.year)}</span>
                  <span>{c.text}</span>
                </div>
              )}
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

/** Stor grön eller röd ruta: hade laget rätt, och vilket år var det? */
function Verdict({ res }: { res: TimelineResultView }) {
  const lost = res.timeline.filter((c) => c.isNew).length;
  return (
    <div className={`tl-verdict ${res.correct ? "right" : "wrong"}`} role="status">
      <strong className="tl-verdict-head">{res.correct ? "✓ Rätt!" : "✗ Fel!"}</strong>
      <span>{res.card.text}</span>
      <span className="tl-verdict-year">{formatYear(res.card.year)}</span>
      {!res.correct && (
        <span className="tl-verdict-note">
          {res.placement === null ? "Ni hann inte placera kortet." : `Ni svarade: ${lowerFirst(slotLabel(res.timeline, res.placement))}.`}
          {lost > 0 && (lost === 1 ? " Omgångens kort försvann." : ` Omgångens ${lost} kort försvann.`)}
        </span>
      )}
    </div>
  );
}

/** Tidslinjen som den såg ut vid felet, med lagets plats i rött och rätt plats i grönt. */
function MissedTimeline({ res }: { res: TimelineResultView }) {
  const at = (i: number) => (
    <>
      {res.placement === i && <div className="tl-mark wrong">✗ Er placering</div>}
      {res.rightPlacement === i && <RightCard card={res.card} />}
    </>
  );
  return (
    <div className="timeline missed">
      <div className="tl-end">↑ Tidigare</div>
      {at(0)}
      {res.timeline.map((c, i) => (
        <Fragment key={c.id}>
          <div className={`tl-card ${c.isNew ? "lost" : ""}`}>
            <span className="year">{formatYear(c.year)}</span>
            <span>{c.text}</span>
          </div>
          {at(i + 1)}
        </Fragment>
      ))}
      <div className="tl-end">↓ Senare</div>
    </div>
  );
}

function RightCard({ card }: { card: { year: number; text: string } }) {
  return (
    <div className="tl-card right">
      <span className="tl-tag">✓ Rätt plats</span>
      <span className="year">{formatYear(card.year)}</span>
      <span>{card.text}</span>
    </div>
  );
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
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
