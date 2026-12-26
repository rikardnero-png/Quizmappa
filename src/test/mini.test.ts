import { describe, expect, it } from "vitest";
import { bankFor } from "../shared/bank";
import { blockedReason, viewFor } from "../shared/game";
import { CATEGORY_IDS } from "../shared/types";
import { Harness } from "./harness";

/** Lobby med tre lag och två spelare i varje, så att alla kategorier går att spela. */
function lobby(teams = 3): Harness {
  const h = new Harness();
  h.act("p1", { type: "join", name: "P1", create: true });
  for (let i = 2; i < teams; i++) h.act("p1", { type: "addTeam" });
  for (let i = 1; i < teams * 2; i++) h.act(`p${i + 1}`, { type: "join", name: `P${i + 1}` });
  return h;
}

describe("minispel", () => {
  it.each(CATEGORY_IDS)("%s går att spela för sig, från lobbyn till resultat och tillbaka", (category) => {
    const h = lobby();
    h.act("p1", { type: "playMini", category });
    expect(h.s.phase).toBe("intro");
    expect(h.s.introCategory).toBe(category);
    h.next();
    expect(h.s.round?.kind).toBe(category);
    // Servern avslutar rundan i Datten själv; här räcker det att tiden går.
    h.runUntil("standings");
    expect(h.s.phase).toBe("standings");
    expect(h.s.lastRoundResult?.category).toBe(category);
    for (const t of h.s.teams) expect(t.score).toBe(h.s.lastRoundResult!.deltas[t.id] ?? 0);
    h.next();
    expect(h.s.phase).toBe("lobby");
    expect(h.s.mini).toBe(false);
    expect(h.s.teams.every((t) => t.score === 0)).toBe(true);
  });

  it("samma minispel kan spelas igen med nollställda poäng och ny kapten", () => {
    const h = lobby();
    h.act("p1", { type: "playMini", category: "hjarnslappet" });
    const captain = h.captain("t1");
    h.next();
    h.runUntil("standings");
    h.s.teams[0].score = 7;
    h.act("p1", { type: "playMini", category: "hjarnslappet" });
    expect(h.s.phase).toBe("intro");
    expect(h.s.teams[0].score).toBe(0);
    expect(h.captain("t1")).not.toBe(captain);
  });

  it("bara värden startar, och inte mitt i ett spel", () => {
    const h = lobby();
    expect(() => h.act("p2", { type: "playMini", category: "resan" })).toThrow("Bara värden");
    h.act("p1", { type: "playMini", category: "resan" });
    expect(() => h.act("p1", { type: "playMini", category: "musik" })).toThrow("redan startat");
    const full = Harness.started();
    expect(() => full.act("a1", { type: "playMini", category: "resan" })).toThrow("redan startat");
    full.choose("hjarnslappet");
    full.runUntil("standings");
    expect(() => full.act("a1", { type: "playMini", category: "resan" })).toThrow("redan startat");
  });

  it("kategorier som inte passar sällskapet är spärrade, och tomma lag räknas inte", () => {
    const h = new Harness();
    h.act("p1", { type: "join", name: "P1", create: true });
    expect(() => h.act("p1", { type: "playMini", category: "resan" })).toThrow("minst två lag");
    h.act("p2", { type: "join", name: "P2" });
    h.act("p1", { type: "addTeam" });
    const blocked = (id: string) => viewFor(h.s, "p1", bankFor(h.s), h.now).categories.find((c) => c.id === id)!.blocked;
    expect(blocked("girig")).toMatch("minst tre lag");
    expect(blocked("flocken")).toMatch("minst tre spelare");
    expect(blocked("resan")).toBeUndefined();
    expect(() => h.act("p1", { type: "playMini", category: "girig" })).toThrow("minst tre lag");
    expect(h.s.phase).toBe("lobby");
    expect(h.s.teams).toHaveLength(3);
    expect(blockedReason(h.s, "girig")).toBeNull();
  });

  it("en kategori som är avstängd i quizet går ändå att spela som minispel", () => {
    const h = lobby();
    h.act("p1", { type: "setCategoryOn", category: "datten", on: false });
    const shown = () => viewFor(h.s, "p1", bankFor(h.s), h.now).categories.map((c) => c.id);
    expect(shown()).toEqual(CATEGORY_IDS);
    h.act("p1", { type: "playMini", category: "datten" });
    h.next();
    expect(h.s.round?.kind).toBe("datten");
    h.runUntil("standings");
    expect(shown()).toEqual(CATEGORY_IDS);
    h.next();
    expect(h.s.settings.off).toEqual(["datten"]);
    h.act("p1", { type: "start" });
    expect(shown()).not.toContain("datten");
  });

  it("inga boosters, och en vanlig omgång efteråt börjar från början", () => {
    const h = lobby();
    h.act("p1", { type: "playMini", category: "resan" });
    h.next();
    h.runUntil("standings");
    expect(viewFor(h.s, "p1", bankFor(h.s), h.now).boosters.open).toBe(false);
    h.next();
    h.act("p1", { type: "start" });
    expect(h.s.phase).toBe("choose");
    expect(h.s.roundNo).toBe(1);
    expect(viewFor(h.s, "p1", bankFor(h.s), h.now).categories.find((c) => c.id === "resan")!.usesLeft).toBe(1);
  });
});
