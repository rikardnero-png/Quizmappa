import { useEffect } from "react";
import { CATEGORY_INFO, type CategoryId } from "../shared/types";
import { categoryRules } from "../shared/rules";
import { BoosterNotes } from "./Boosters";
import { CATEGORY_ICON } from "./effects";
import { HostSkip, type Ctx } from "./GameScreen";

/** Visas när kategorin är vald: så spelar ni och så räknas poängen. Klockan startar först när värden trycker. */
export function IntroView({ ctx, category }: { ctx: Ctx; category: CategoryId }) {
  const { view } = ctx;
  // Kategorivalet kan vara nedskrollat. Börja alltid överst i reglerna.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const sizes = view.teams.map((t) => Math.max(t.size ?? 1, view.players.filter((p) => p.teamId === t.id).length));
  const rules = categoryRules(category, {
    teams: view.teams.length,
    soloTeam: sizes.some((n) => n < 2),
    unevenTeams: sizes.some((n) => n !== sizes[0]),
  });
  return (
    <section className="intro">
      <div className="intro-head">
        <span className="intro-icon" aria-hidden>
          {CATEGORY_ICON[category]}
        </span>
        <h2 className="title">{CATEGORY_INFO[category].name}</h2>
      </div>
      <div className="intro-card">
        <h3>Så spelar ni</h3>
        <ol>
          {rules.how.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      </div>
      <div className="intro-card">
        <h3>Så räknas poängen</h3>
        <dl>
          {rules.points.map(([what, points]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd>{points}</dd>
            </div>
          ))}
        </dl>
        {rules.note && <p className="intro-note">{rules.note}</p>}
      </div>
      <BoosterNotes ctx={ctx} />
      <HostSkip ctx={ctx} label="Starta" />
    </section>
  );
}
