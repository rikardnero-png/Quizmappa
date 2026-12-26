import { describe, expect, it } from "vitest";
import { bank } from "../shared/bank";
import { dropRemovedCategories, tick, viewFor } from "../shared/game";
import { CATEGORY_IDS, OPTIONAL_CATEGORIES, type GameState } from "../shared/types";
import { Harness } from "./harness";

function lobby(): Harness {
  const h = new Harness();
  h.act("a1", { type: "join", name: "Anna", create: true });
  h.act("b1", { type: "join", name: "Bertil" });
  return h;
}
const shown = (h: Harness) => viewFor(h.s, "a1", bank, h.now).categories.map((c) => c.id);

describe("minispel av och på", () => {
  it("alla är med från början, och ett avstängt syns inte och går inte att välja", () => {
    const h = lobby();
    expect(shown(h)).toEqual(CATEGORY_IDS);
    h.act("a1", { type: "setCategoryOn", category: "datten", on: false });
    h.act("a1", { type: "setCategoryOn", category: "hinderbana", on: false });
    h.act("a1", { type: "setCategoryOn", category: "hinderbana", on: true });
    expect(shown(h)).toEqual(CATEGORY_IDS.filter((c) => c !== "datten"));
    h.act("a1", { type: "start" });
    expect(() => h.choose("datten")).toThrow();
    h.choose("hinderbana");
    expect(h.s.round?.kind).toBe("hinderbana");
  });

  it("bara värden ändrar, bara i lobbyn och bara de tre minispelen", () => {
    const h = lobby();
    expect(() => h.act("b1", { type: "setCategoryOn", category: "datten", on: false })).toThrow();
    expect(() => h.act("a1", { type: "setCategoryOn", category: "resan", on: false })).toThrow();
    h.act("a1", { type: "start" });
    expect(() => h.act("a1", { type: "setCategoryOn", category: "datten", on: false })).toThrow();
  });

  it("slumpen väljer aldrig ett avstängt minispel, och valet finns kvar till nästa spel", () => {
    const h = lobby();
    for (const category of OPTIONAL_CATEGORIES) h.act("a1", { type: "setCategoryOn", category, on: false });
    h.act("a1", { type: "start" });
    for (let i = 0; i < 200; i++) {
      const s = tick(structuredClone(h.s), { ...h.ctx(), now: h.s.deadline! });
      expect(OPTIONAL_CATEGORIES).not.toContain(s.introCategory);
    }
    h.act("a1", { type: "abortGame" });
    expect(h.s.settings.off).toEqual(OPTIONAL_CATEGORIES);
  });
});

describe("sparade spel med en borttagen kategori", () => {
  it("låter laget välja en ny kategori och tar bort den ur sammanställningen", () => {
    const h = lobby();
    h.act("a1", { type: "start" });
    const old = {
      ...h.s,
      phase: "round",
      round: { kind: "budkrig" },
      deadline: null,
      log: [{ category: "budkrig", deltas: {} }, { category: "sport", deltas: {} }],
    } as unknown as GameState;
    const s = dropRemovedCategories(old, h.now);
    expect(s.phase).toBe("choose");
    expect(s.round).toBeNull();
    expect(s.deadline).toBeGreaterThan(h.now);
    expect(s.log!.map((l) => l.category)).toEqual(["sport"]);
  });
});
