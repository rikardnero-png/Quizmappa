import { describe, expect, it } from "vitest";
import { PUSH_ROOMS, pushPlacement } from "../shared/categories/knuffrummen";
import { bank, kidsBank } from "../shared/bank";
import { viewFor } from "../shared/game";
import { cornered, isOpen, loadRoom, pathTo, replay } from "../shared/push";
import type { PushRound, PushView } from "../shared/types";
import { Harness } from "./harness";

const score = (h: Harness, id: string) => h.s.teams.find((t) => t.id === id)!.score;

function playing() {
  const h = Harness.started();
  h.choose("knuffrummen");
  const r = () => h.s.round as PushRound;
  const set = bank.rooms.find((x) => x.id === r().setId)!;
  const solve = (teamId: string, room: number) => h.act(h.captain(teamId), { type: "pushMoves", room, moves: set.rooms[room].sol });
  return { h, r, set, solve };
}

describe("Knuffrummen", () => {
  it("har rum som går att lösa, även i barnläget", () => {
    const sets = [...bank.rooms, ...kidsBank.rooms];
    expect(bank.rooms.length).toBeGreaterThanOrEqual(20);
    expect(kidsBank.rooms.length).toBeGreaterThanOrEqual(8);
    expect(new Set(sets.map((s) => s.id)).size).toBe(sets.length);
    const seen = new Set<string>();
    for (const s of sets) {
      expect(s.rooms.length, s.id).toBe(PUSH_ROOMS);
      for (const room of s.rooms) {
        const start = loadRoom(room.rows);
        expect(start.boxes.length, s.id).toBe(start.goals.length);
        expect(isOpen(start), s.id).toBe(false);
        expect(new Set(room.rows.map((x) => x.length)).size, s.id).toBe(1);
        expect(replay(room.rows, room.sol)?.out, s.id).toBe(true);
        seen.add(room.rows.join("\n"));
      }
    }
    expect(seen.size).toBe(sets.length * PUSH_ROOMS);
  });

  it("knuffar men drar inte, och dörren är låst tills väskan står rätt", () => {
    const rows = ["######", "#@$. D", "######"];
    expect(replay(rows, "l")).toBeNull();
    expect(replay(rows, "x")).toBeNull();
    const pushed = replay(rows, "r")!;
    expect(isOpen(pushed)).toBe(true);
    expect(replay(rows, "rl")!.boxes).toEqual(pushed.boxes);
    const corner = replay(["#####", "#   #", "#@$ #", "#.  D", "#####"], "")!;
    expect(cornered(corner, corner.w + 1)).toBe(true);
    expect(cornered(corner, corner.w + 2)).toBe(false);
    expect(pathTo(corner, corner.w + 3)).toBe("urr");
    expect(pathTo(corner, corner.door)).toBe("");
  });

  it("först ut vinner och de andra får 30 sekunder till", () => {
    const { h, r, set, solve } = playing();
    expect(r().step).toBe("count");
    // Rummet syns inte under nedräkningen, och drag räknas inte.
    expect((viewFor(h.s, "b1", bank, h.now).round as PushView).room).toBeUndefined();
    solve("t1", 0);
    expect(r().teams.t1.at).toEqual([]);
    h.wait(3);
    expect(r().step).toBe("play");

    h.wait(20);
    solve("t1", 0);
    expect(r().teams.t1.at).toEqual([20_000]);
    // Samma lösning en gång till är ett sent meddelande och ändrar inget.
    solve("t1", 0);
    expect(r().teams.t1.at.length).toBe(1);

    // Bara kaptenen styr, och ogiltiga drag stoppas.
    const mate = h.s.players.find((p) => p.teamId === "t1" && p.id !== h.captain("t1"))!.id;
    expect(() => h.act(mate, { type: "pushMoves", room: 1, moves: "" })).toThrow();
    expect(() => h.act(h.captain("t1"), { type: "pushMoves", room: 1, moves: set.rooms[1].sol + "u" })).toThrow();

    // Laget ser sina egna drag men andra lag ser bara hur många rum som är klara.
    const some = set.rooms[1].sol.slice(0, 3);
    h.act(h.captain("t1"), { type: "pushMoves", room: 1, moves: some });
    expect((viewFor(h.s, mate, bank, h.now).round as PushView).room).toMatchObject({ index: 1, moves: some });
    const other = viewFor(h.s, "b1", bank, h.now).round as PushView;
    expect(other.room).toMatchObject({ index: 0, moves: "" });
    expect(other.at.t1.length).toBe(1);
    expect(other.solution).toBeUndefined();

    h.wait(40);
    solve("t1", 1);
    solve("t2", 0);
    solve("t1", 2);
    expect(h.s.deadline).toBe(h.now + 30_000);
    expect((viewFor(h.s, mate, bank, h.now).round as PushView).room).toBeUndefined();
    h.wait(30);
    expect(r().step).toBe("done");
    expect((viewFor(h.s, "b1", bank, h.now).round as PushView).solution).toBe(set.rooms[1].sol);
    h.next();
    expect(h.s.phase).toBe("standings");
    expect([score(h, "t1"), score(h, "t2")]).toEqual([4, 2]);
  });

  it("tar slut direkt när alla är ute, annars efter fyra minuter", () => {
    const a = playing();
    a.h.wait(3);
    for (const id of ["t1", "t2"]) for (let i = 0; i < PUSH_ROOMS; i++) a.solve(id, i);
    expect(a.r().step).toBe("done");

    const b = playing();
    b.h.wait(3);
    b.h.wait(239);
    expect(b.r().step).toBe("play");
    b.h.wait(1);
    expect(b.r().step).toBe("done");
    b.h.next();
    expect([score(b.h, "t1"), score(b.h, "t2")]).toEqual([0, 0]);
  });

  it("rangordnar efter antal rum och sedan tid", () => {
    expect(pushPlacement({ a: [10, 90], b: [30, 60], c: [5], d: [] })).toEqual({ a: 2, b: 4, c: 1, d: 0 });
    expect(pushPlacement({ a: [10], b: [10] })).toEqual({ a: 4, b: 4 });
  });
});
