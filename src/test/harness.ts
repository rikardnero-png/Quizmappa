import { bankFor } from "../shared/bank";
import { applyAction, captainOf, createGame, isSkippable, tick, viewFor, type Ctx } from "../shared/game";
import type { Action, CategoryId, GameState } from "../shared/types";

export function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export class Harness {
  now = 1_000_000;
  rand = seeded(7);
  s: GameState = createGame("ABCD", this.now);
  ctx(): Ctx {
    return { now: this.now, rand: this.rand, bank: bankFor(this.s) };
  }
  act(playerId: string, action: Action) {
    this.s = applyAction(this.s, playerId, action, this.ctx());
    this.render();
  }
  wait(seconds: number) {
    this.now += seconds * 1000;
    this.s = tick(structuredClone(this.s), this.ctx());
    this.render();
  }
  /** Bygger allas skärmar efter varje steg, precis som servern gör. Kraschar en skärm faller testet. */
  private render() {
    for (const p of this.s.players) viewFor(this.s, p.id, bankFor(this.s), this.now);
  }
  /** Värden trycker Fortsätt. */
  next() {
    this.act(this.s.hostId!, { type: "skip" });
  }
  /** Låt tiden gå och tryck Fortsätt när det behövs, tills spelet når en viss fas. */
  runUntil(phase: GameState["phase"]) {
    for (let i = 0; i < 3000 && this.s.phase !== phase; i++) {
      if (isSkippable(this.s)) this.next();
      else this.wait(5);
    }
  }
  captain(teamId: string) {
    return captainOf(this.s, teamId)!;
  }
  /** Spelare a1, a2 i lag t1 och b1 i lag t2. */
  static started(): Harness {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a2", { type: "join", name: "Alva" });
    h.act("a2", { type: "setTeam", teamId: "t1" });
    h.act("a1", { type: "start" });
    return h;
  }
  chooser() {
    return this.s.teams[this.s.chooserIndex % this.s.teams.length].id;
  }
  /** Väljer kategori och startar omgången direkt, förbi introt. */
  choose(category: CategoryId) {
    this.act(this.captain(this.chooser()), { type: "chooseCategory", category });
    this.next();
  }
}

