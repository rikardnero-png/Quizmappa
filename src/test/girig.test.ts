import { describe, expect, it } from "vitest";
import { bank } from "../shared/bank";
import { viewFor } from "../shared/game";
import { GREED_NUMBERS, greedGains, greedPlacement } from "../shared/categories/girig";
import type { GreedRound, GreedView } from "../shared/types";
import { Harness } from "./harness";

const score = (h: Harness, id: string) => h.s.teams.find((t) => t.id === id)!.score;

/** Tre lag med en spelare var: a1 (t1), b1 (t2), c1 (t3). */
function threeTeams(): Harness {
  const h = new Harness();
  h.act("a1", { type: "join", name: "Anna", create: true });
  h.act("a1", { type: "addTeam" });
  h.act("b1", { type: "join", name: "Bertil" });
  h.act("c1", { type: "join", name: "Cesar" });
  h.act("a1", { type: "setTeam", teamId: "t1" });
  h.act("b1", { type: "setTeam", teamId: "t2" });
  h.act("c1", { type: "setTeam", teamId: "t3" });
  h.act("a1", { type: "start" });
  return h;
}

describe("Girig", () => {
  it("bara den som är ensam om sitt tal får det, potterna ger 4/2/1", () => {
    const h = threeTeams();
    h.choose("girig");
    const r = () => h.s.round as GreedRound;
    expect(r().step).toBe("talk");
    // Under pratet går det inte att låsa.
    expect(() => h.act(h.captain("t1"), { type: "greedPick", option: 2 })).toThrow();
    h.wait(30);
    expect(r().step).toBe("lock");

    // Runda 1: t1 och t2 krockar på 40, t3 tar 10 ensam.
    h.act(h.captain("t1"), { type: "greedPick", option: 2 });
    expect(() => h.act(h.captain("t1"), { type: "greedPick", option: 1 })).toThrow();
    // Andra lag ser inte vad t1 låst.
    const other = viewFor(h.s, h.captain("t2"), bank, h.now).round as GreedView;
    expect(other.picks).toBeUndefined();
    expect(other.myPick).toBeNull();
    expect(other.locked.t1).toBe(true);
    h.act(h.captain("t2"), { type: "greedPick", option: 2 });
    h.act(h.captain("t3"), { type: "greedPick", option: 0 });
    expect(r().step).toBe("result");
    expect(r().gained).toEqual({ t1: 0, t2: 0, t3: 10 });

    // Runda 2: alla olika. Runda 3–5: t1 låser inte, t2 tar högsta.
    h.next();
    h.wait(30);
    h.act(h.captain("t1"), { type: "greedPick", option: 2 });
    h.act(h.captain("t2"), { type: "greedPick", option: 1 });
    h.act(h.captain("t3"), { type: "greedPick", option: 0 });
    expect(r().pots).toEqual({ t1: 60, t2: 40, t3: 40 });
    for (let i = 2; i < GREED_NUMBERS.length; i++) {
      h.next();
      h.next(); // värden hoppar över pratet
      h.act(h.captain("t2"), { type: "greedPick", option: 2 });
      h.act(h.captain("t3"), { type: "greedPick", option: 0 });
      h.wait(45);
    }
    expect(r().pots).toEqual({ t1: 60, t2: 40 + 80 + 100 + 120, t3: 40 + 50 + 70 + 90 });
    h.next();
    expect(r().step).toBe("done");
    h.next();
    expect(h.s.phase).toBe("standings");
    expect([score(h, "t1"), score(h, "t2"), score(h, "t3")]).toEqual([1, 4, 2]);
  });

  it("lika pott delar den högre placeringen och tom pott ger 0", () => {
    expect(greedPlacement({ a: 100, b: 100, c: 50, d: 0 })).toEqual({ a: 4, b: 4, c: 1, d: 0 });
    expect(greedGains({ a: 1, b: 1, c: null, d: 2 }, [10, 20, 40])).toEqual({ a: 0, b: 0, c: 0, d: 40 });
  });

  it("går inte att välja med bara två lag", () => {
    const h = Harness.started();
    expect(viewFor(h.s, "a1", bank, h.now).categories.find((c) => c.id === "girig")!.blocked).toBeTruthy();
    expect(() => h.choose("girig")).toThrow();
    const h3 = threeTeams();
    expect(viewFor(h3.s, "a1", bank, h3.now).categories.find((c) => c.id === "girig")!.blocked).toBeUndefined();
  });
});
