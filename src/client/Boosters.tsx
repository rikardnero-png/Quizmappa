import { useState } from "react";
import type { BoosterType } from "../shared/types";
import type { Ctx } from "./GameScreen";
import { Icon } from "./icons";

const INFO: Record<BoosterType, { name: string; text: string; target: boolean }> = {
  joker: { name: "Joker", text: "Era poäng i nästa kategori dubblas (minus också!).", target: false },
  sabotage: { name: "Sabotage", text: "Ett lag ni väljer får bara hälften av sina poäng i nästa kategori.", target: true },
  stold: { name: "Stöldrundan", text: "Ni snor hälften av poängen som ett lag ni väljer tar i nästa kategori.", target: true },
};
const TYPES: BoosterType[] = ["joker", "sabotage", "stold"];

/** Vilka boosters som gäller i nästa kategori. */
export function BoosterNotes({ ctx }: { ctx: Ctx }) {
  return (ctx.view.boosters?.pending ?? []).map((p, i) => (
    <p key={i} className="booster-note">
      <Icon name={p.type} size={16} /> {ctx.teamName(p.teamId)} spelar {INFO[p.type].name}
      {p.target ? ` mot ${ctx.teamName(p.target)}` : ""} i {ctx.view.phase === "intro" ? "den här kategorin" : "nästa kategori"}!
    </p>
  ));
}

/** Boosters: en av varje per lag och spel. Används mellan omgångarna och medan kategorin väljs. */
export function Boosters({ ctx }: { ctx: Ctx }) {
  const { view, send } = ctx;
  const b = view.boosters;
  const [open, setOpen] = useState<BoosterType | null>(null);
  if (!b?.open) return null;
  const myTeam = view.me?.teamId;
  const captain = !!myTeam && ctx.amCaptainOf(myTeam);
  const used = (myTeam && b.used[myTeam]) || [];
  const hasPending = b.pending.some((p) => p.teamId === myTeam);
  const info = open ? INFO[open] : null;
  return (
    <div className="boosters">
      <BoosterNotes ctx={ctx} />
      {myTeam && (
        <div className="booster-row">
          {TYPES.map((t) => (
            <button
              key={t}
              className="booster-btn"
              disabled={used.includes(t) || hasPending}
              onClick={() => setOpen(t)}
              title={INFO[t].name}
            >
              <Icon name={t} size={20} />
              {INFO[t].name}
            </button>
          ))}
        </div>
      )}
      {info && open && (
        <div className="modal-backdrop" onClick={() => setOpen(null)}>
          <div className="modal cat-detail" onClick={(e) => e.stopPropagation()}>
            <div className="cat-detail-icon booster-icon">
              <Icon name={open} size={40} />
            </div>
            <h3>{info.name}</h3>
            <p>{info.text}</p>
            <p className="hint">Varje lag kan använda den en gång per spel.</p>
            {!captain ? (
              <p className="hint">{ctx.captainName(myTeam!)} är kapten och bestämmer.</p>
            ) : info.target ? (
              view.teams
                .filter((t) => t.id !== myTeam)
                .map((t) => (
                  <button
                    key={t.id}
                    className="primary big"
                    style={{ background: t.color }}
                    onClick={() => {
                      send({ type: "useBooster", booster: open, target: t.id });
                      setOpen(null);
                    }}
                  >
                    Mot {t.name}
                  </button>
                ))
            ) : (
              <button
                className="primary big"
                onClick={() => {
                  send({ type: "useBooster", booster: open });
                  setOpen(null);
                }}
              >
                Spela {info.name}
              </button>
            )}
            <button className="big" onClick={() => setOpen(null)}>
              Stäng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
