import { useEffect, useState } from "react";
import { CategoryGrid } from "./CategoryGrid";
import { HostSkip, type Ctx } from "./GameScreen";
import { Icon } from "./icons";

/** Värden väljer vilken kategori som ska spelas för sig. Visas i stället för lobbyn. */
export function MiniPicker({ ctx, onBack }: { ctx: Ctx; onBack: () => void }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <main className="lobby">
      <div className="lobby-top">
        <button className="icon-btn" onClick={onBack} aria-label="Tillbaka">
          <Icon name="back" size={20} />
        </button>
        <span className="eyebrow">Minispel</span>
        <span className="icon-btn-space" />
      </div>
      <div className="choose-head">
        <h2>Välj minispel</h2>
        <p>Ni spelar bara det här och ser sedan vem som vann.</p>
      </div>
      <CategoryGrid ctx={ctx} verb="Spela" onPick={(category) => ctx.send({ type: "playMini", category })} />
    </main>
  );
}

/** Resultatet efter ett minispel. Värden väljer om ni spelar igen, byter minispel eller går till lobbyn. */
export function MiniResult({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [picking]);
  const played = view.lastRoundResult!.category;
  const canReplay = !view.categories.find((c) => c.id === played)?.blocked;
  const sorted = [...view.teams].sort((a, b) => b.score - a.score);
  const winners = sorted.filter((t) => t.score === sorted[0].score);

  if (picking) {
    return (
      <section>
        <div className="choose-head">
          <h2>Välj minispel</h2>
        </div>
        <CategoryGrid ctx={ctx} verb="Spela" onPick={(category) => send({ type: "playMini", category })} />
        <button className="secondary big" onClick={() => setPicking(false)}>
          Tillbaka
        </button>
      </section>
    );
  }
  return (
    <section>
      <h2 className="title">{winners.length === 1 ? `${winners[0].name} vann!` : "Oavgjort!"}</h2>
      <ol className="standings">
        {sorted.map((t) => (
          <li key={t.id} style={{ borderColor: t.color }}>
            <span className="name">{t.name}</span>
            <strong>{t.score}</strong>
          </li>
        ))}
      </ol>
      {view.me!.isHost ? (
        <div className="mini-actions">
          {canReplay && (
            <button className="primary big" onClick={() => send({ type: "playMini", category: played })}>
              Spela igen
            </button>
          )}
          <button className="secondary big" onClick={() => setPicking(true)}>
            Välj ett annat minispel
          </button>
          <button className="big" onClick={() => send({ type: "skip" })}>
            Till lobbyn
          </button>
        </div>
      ) : view.players.find((p) => p.id === view.hostId)?.connected ? (
        <p className="hint">Väntar på att {ctx.playerName(view.hostId!)} väljer vad ni gör härnäst…</p>
      ) : (
        <HostSkip ctx={ctx} label="Till lobbyn" />
      )}
    </section>
  );
}
