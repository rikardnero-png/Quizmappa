import { useState } from "react";
import type { CategoryId } from "../shared/types";
import type { Ctx } from "./GameScreen";
import { CategoryIcon } from "./icons";

interface Props {
  ctx: Ctx;
  /** Knappens verb: "Välj" eller "Spela". */
  verb: string;
  /** Saknas för den som inte får välja. */
  onPick?: (category: CategoryId) => void;
  /** Visas i stället för knappen när man inte får välja. */
  waiting?: string;
}

/** Alla kategorier som rutor. Ett tryck visar vad kategorin går ut på och knappen för att välja den. */
export function CategoryGrid({ ctx, verb, onPick, waiting }: Props) {
  const { view } = ctx;
  const [open, setOpen] = useState<CategoryId | null>(null);
  const picked = view.categories.find((c) => c.id === open);
  return (
    <>
      <div className="cat-grid">
        {view.categories.map((c, i) => (
          <button
            key={c.id}
            className={`cat-card ${c.usesLeft <= 0 || c.blocked ? "used" : ""} ${open === c.id ? "active" : ""}`}
            style={{ animationDelay: `${i * 45}ms` }}
            onClick={() => setOpen(open === c.id ? null : c.id)}
          >
            <CategoryIcon id={c.id} size={40} className="cat-card-icon" />
            <span className="cat-card-name">{c.name}</span>
            {c.usesLeft <= 0 ? <span className="cat-card-used">Spelad</span> : c.blocked && <span className="cat-card-used">Ospelbar</span>}
          </button>
        ))}
      </div>
      {picked && (
        <div className="modal-backdrop" onClick={() => setOpen(null)}>
          <div className="modal cat-detail" onClick={(e) => e.stopPropagation()}>
            <div className="cat-detail-icon">
              <CategoryIcon id={picked.id} size={72} />
            </div>
            <h3>{picked.name}</h3>
            <p>{picked.short}</p>
            {picked.blocked ? (
              <p className="hint">{picked.blocked}</p>
            ) : picked.usesLeft <= 0 ? (
              <p className="hint">Den här kategorin är redan spelad.</p>
            ) : onPick ? (
              <button className="primary big" onClick={() => onPick(picked.id)}>
                {verb} {picked.name}
              </button>
            ) : (
              <p className="hint">{waiting}</p>
            )}
            <button className="big" onClick={() => setOpen(null)}>
              Stäng
            </button>
          </div>
        </div>
      )}
    </>
  );
}
