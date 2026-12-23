import { describe, expect, it } from "vitest";
import { bank, kidsBank } from "../shared/bank";
import { FILM_POINTS, FILMS_PER_ROUND } from "../shared/categories/film";
import { viewFor } from "../shared/game";
import { matches } from "../shared/text";
import type { FilmRound, FilmView } from "../shared/types";
import { Harness } from "./harness";

function start() {
  const h = Harness.started();
  h.choose("film");
  const r = () => h.s.round as FilmRound;
  const film = () => bank.films.find((f) => f.id === r().films[r().index])!;
  const view = (p: string) => viewFor(h.s, p, bank, h.now).round as FilmView;
  return { h, r, film, view };
}

describe("Gissa filmen", () => {
  it("ritar i tre steg och avslöjar inget i förväg", () => {
    const { h, r, film, view } = start();
    expect(new Set(r().films).size).toBe(FILMS_PER_ROUND);
    expect(view("b1").layers).toEqual(film().layers.slice(0, 1));
    expect(view("b1").result).toBeUndefined();
    expect(JSON.stringify(view("b1"))).not.toContain(film().id);
    h.wait(20);
    expect(view("b1").layers).toHaveLength(2);
    expect(view("b1").currentPoints).toBe(2);
    h.wait(20);
    expect(view("b1").layers).toHaveLength(3);
    h.wait(20);
    expect(r().step).toBe("result");
    expect(view("b1").result!.title).toBe(film().answer);
    expect(h.s.deadline).toBeNull();
  });

  it("ett lag per steg, ett försök per film, och poängen följer steget", () => {
    const { h, r, film, view } = start();
    h.act("a2", { type: "filmAnswer", text: film().answer.toLowerCase() });
    expect(view("b1").taken).toEqual({ t1: 3 });
    expect(view("b1").myAnswer).toBeUndefined();
    expect(JSON.stringify(view("b1"))).not.toContain(film().answer.toLowerCase());
    expect(() => h.act("a1", { type: "filmAnswer", text: "igen" })).toThrow();
    expect(() => h.act("b1", { type: "filmAnswer", text: film().answer })).toThrow();
    // Bara t2 är kvar, så nästa steg kommer direkt.
    h.act("b1", { type: "filmNext" });
    expect(r().level).toBe(1);
    h.act("b1", { type: "filmAnswer", text: film().answer });
    expect(r().step).toBe("result");
    expect(r().points).toEqual({ t1: 3, t2: 2 });

    h.next();
    expect(r().index).toBe(1);
    h.act("a1", { type: "filmNext" });
    expect(r().level).toBe(0);
    h.act("b1", { type: "filmNext" });
    expect(r().level).toBe(1);
    h.act("b1", { type: "filmAnswer", text: "helt fel film" });
    h.act("a1", { type: "filmNext" });
    h.act("a1", { type: "filmNext" });
    expect(r().step).toBe("result");
    expect(r().points).toEqual({ t1: 3, t2: 2 });

    h.runUntil("standings");
    expect(h.s.teams.map((t) => t.score)).toEqual([3, 2]);
  });

  it("finns i barnläget med bara barnfilmer", () => {
    const h = new Harness();
    h.act("a1", { type: "join", name: "Anna", create: true });
    h.act("b1", { type: "join", name: "Bertil" });
    h.act("a1", { type: "setKids", kids: true });
    h.act("a1", { type: "start" });
    h.choose("film");
    for (const id of (h.s.round as FilmRound).films) expect(kidsBank.films.some((f) => f.id === id)).toBe(true);
  });
});

describe("filmerna", () => {
  it("har tre steg som är ren SVG utan skript eller länkar", () => {
    expect(new Set(bank.films.map((f) => f.id)).size).toBe(bank.films.length);
    expect(kidsBank.films.length).toBeGreaterThanOrEqual(FILMS_PER_ROUND * 2);
    for (const f of bank.films) {
      expect(f.layers, f.id).toHaveLength(FILM_POINTS.length);
      expect(f.layers.join(""), f.id).not.toMatch(/<script|<image|<use|href|\son\w+=|url\(/i);
    }
  });
  it("svaren förväxlas inte med varandra", () => {
    for (const a of bank.films) {
      for (const text of [a.answer, ...(a.accept ?? [])]) {
        const hits = bank.films.filter((f) => matches(text, [f.answer, ...(f.accept ?? [])])).map((f) => f.id);
        expect(hits, text).toEqual([a.id]);
      }
    }
  });
});
