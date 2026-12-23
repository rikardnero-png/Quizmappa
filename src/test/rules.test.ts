import { describe, expect, it } from "vitest";
import { BID_FAIL, BID_SUCCESS } from "../shared/categories/budkrig";
import { TAG_DUEL_POINTS, TAG_PLACE_POINTS } from "../shared/categories/datten";
import { DUEL_POINTS } from "../shared/categories/duellen";
import { FILM_POINTS } from "../shared/categories/film";
import { GREED_PLACE_POINTS } from "../shared/categories/girig";
import { HURDLE_PLACE_POINTS } from "../shared/categories/hinderbana";
import { BRAIN_FAST_SECONDS } from "../shared/categories/hjarnslappet";
import { trustPoints } from "../shared/categories/litar";
import { PUSH_PLACE_POINTS } from "../shared/categories/knuffrummen";
import { NEAR_PLACE_POINTS } from "../shared/categories/narmast";
import { PING_PLACE_POINTS } from "../shared/categories/pingpong";
import { PERCENT_FIRST_BONUS, PERCENT_POINTS } from "../shared/categories/procenten";
import { SCALE_BANDS, SCALE_COUNTER } from "../shared/categories/skalan";
import { ATHLETE_POINTS, SPORT_POINTS } from "../shared/categories/sport";
import { TEN_PLACE_POINTS } from "../shared/categories/tiokampen";
import { RESAN_POINTS, viewFor } from "../shared/game";
import { categoryRules } from "../shared/rules";
import { CATEGORY_IDS, type CategoryId } from "../shared/types";
import { Harness } from "./harness";

const points = (c: CategoryId, teams = 4, soloTeam = false) => categoryRules(c, { teams, soloTeam }).points.map(([, p]) => p);
const placement = (list: number[]) => list.map((p) => (p ? `+${p}` : "0"));

describe("introt före varje kategori", () => {
  it("väntar utan klocka tills värden startar", () => {
    const h = Harness.started();
    h.act(h.captain(h.chooser()), { type: "chooseCategory", category: "resan" });
    expect(h.s.phase).toBe("intro");
    expect(h.s.deadline).toBeNull();
    h.wait(600);
    const view = viewFor(h.s, "b1", h.ctx().bank, h.now);
    expect(view.currentCategory).toBe("resan");
    expect(view.round).toBeNull();
    expect(() => h.act("b1", { type: "skip" })).toThrow();
    h.next();
    expect(h.s.phase).toBe("round");
    expect(h.s.round?.kind).toBe("resan");
    expect(h.s.deadline).toBe(h.now + 30_000);
  });

  it("visas också när tiden för kategorivalet går ut", () => {
    const h = Harness.started();
    h.wait(60);
    expect(h.s.phase).toBe("intro");
    const category = h.s.introCategory;
    h.next();
    expect(h.s.round?.kind).toBe(category);
  });

  it("förklarar alla kategorier kort", () => {
    for (const c of CATEGORY_IDS) {
      const r = categoryRules(c, { teams: 2, soloTeam: true });
      expect(r.how.length, c).toBeGreaterThan(1);
      expect(r.how.length, c).toBeLessThanOrEqual(4);
      expect(r.points.length, c).toBeGreaterThan(1);
    }
  });

  it("Duellen nämner tre dueller bara vid en mot en", () => {
    const first = (teams: number, soloTeam: boolean, unevenTeams: boolean) =>
      categoryRules("duellen", { teams, soloTeam, unevenTeams }).how[0];
    expect(first(2, true, false)).toContain("tre dueller");
    expect(first(2, true, true)).not.toContain("tre dueller");
    expect(first(3, true, false)).not.toContain("tre dueller");
  });

  it("anger samma poäng som spelet räknar med", () => {
    expect(points("resan").slice(0, 2)).toEqual([`+${RESAN_POINTS[0]}`, RESAN_POINTS.slice(1).join(", ")]);
    expect(points("procenten").slice(0, 5)).toEqual([...([90, 50, 10, 1] as const).map((l) => `+${PERCENT_POINTS[l]}`), `+${PERCENT_FIRST_BONUS} extra`]);
    expect(categoryRules("hjarnslappet", { teams: 2, soloTeam: false }).points[0]).toEqual([`Rätt inom ${BRAIN_FAST_SECONDS} sekunder`, "+2"]);
    expect(points("duellen")[0]).toBe(`+${DUEL_POINTS}`);
    expect(points("pingpong")).toEqual(placement(PING_PLACE_POINTS));
    expect(points("pingpong", 2)).toEqual(placement(PING_PLACE_POINTS.slice(0, 2)));
    expect(points("girig")).toEqual(placement(GREED_PLACE_POINTS));
    expect(points("tiokampen")).toEqual(placement(TEN_PLACE_POINTS));
    expect(points("hinderbana")).toEqual(placement(HURDLE_PLACE_POINTS));
    expect(points("knuffrummen")).toEqual(placement(PUSH_PLACE_POINTS));
    expect(points("datten")).toEqual(placement(TAG_PLACE_POINTS));
    expect(points("datten", 2)).toEqual(placement(TAG_DUEL_POINTS));
    expect(points("narmast")).toEqual([...placement(NEAR_PLACE_POINTS), "+1"]);
    expect(points("sport")).toEqual([ATHLETE_POINTS.join(", "), `+${SPORT_POINTS.player}`, `+${SPORT_POINTS.record}`]);
    expect(points("film")).toEqual([`+${FILM_POINTS[0]}`, FILM_POINTS.slice(1).join(", "), "0"]);
    expect(points("budkrig")).toEqual([`+${BID_SUCCESS}`, `+${BID_FAIL} till alla andra lag`]);
    expect(categoryRules("skalan", { teams: 2, soloTeam: false }).points.slice(0, 3)).toEqual(
      SCALE_BANDS.map(([steps, p]) => [`Högst ${steps} steg från talet`, `+${p}`]),
    );
    expect(points("skalan")[3]).toBe(`+${SCALE_COUNTER}`);

    const trust = (answer: number, guess: "right" | "wrong" | null, solo = false) =>
      trustPoints({ answererId: "a", questionId: "q", answer, guess, solo }, 0);
    expect(points("litar", 2, true)).toEqual([trust(0, "right"), trust(1, "wrong"), trust(0, "wrong"), trust(0, null, true)].map((p) => (p ? `+${p}` : "0")));
  });
});
