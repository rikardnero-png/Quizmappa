import { inCountry } from "../shared/countries";
import { describe, expect, it } from "vitest";
import { bank, kidsBank } from "../shared/bank";
import { bestMatch, matches, normalize } from "../shared/text";

describe("frågebanken", () => {
  it("har unika id:n", () => {
    const ids = [...bank.trips, ...bank.lists, ...bank.events, ...bank.finals, ...bank.tiebreaks, ...bank.places].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("varje resa har fem ledtrådar", () => {
    for (const t of bank.trips) expect(t.clues, t.id).toHaveLength(5);
    for (const t of bank.trips) expect(t.image?.url, t.id).toMatch(/^https:\/\/[a-z.]*wikimedia\.org\//);
  });
  it("varje topplista har tio svar som inte förväxlas med varandra", () => {
    for (const l of bank.lists) {
      expect(l.answers, l.id).toHaveLength(10);
      const candidates = l.answers.map((a) => [a.text, ...(a.accept ?? [])]);
      candidates.forEach((variants, i) => {
        for (const v of variants) expect(bestMatch(v, candidates), `${l.id}: ${v}`).toBe(i);
      });
    }
  });
  it("finalfrågor har ett giltigt rätt svar", () => {
    for (const f of bank.finals) expect(f.options[f.correct], f.id).toBeDefined();
  });
  it("tidslinjen räcker till två omgångar", () => {
    expect(bank.events.length).toBeGreaterThanOrEqual(20);
  });
});

describe("textmatchning", () => {
  it("tål versaler, accenter och små stavfel", () => {
    expect(normalize("  Québec! ")).toBe("quebec");
    expect(matches("göteborg", ["Göteborg"])).toBe(true);
    expect(matches("Goteborg", ["Göteborg"])).toBe(true);
    expect(matches("Götebrog", ["Göteborg"])).toBe(true);
    expect(matches("Saskatchewan", ["Saskatchewan"])).toBe(true);
    expect(matches("Saskachewan", ["Saskatchewan"])).toBe(true);
  });
  it("snälltolkar stavning", () => {
    expect(matches("Reikjavik", ["Reykjavik"])).toBe(true);
    expect(matches("Barselona", ["Barcelona"])).toBe(true);
    expect(matches("Saskachevan", ["Saskatchewan"])).toBe(true);
    expect(matches("Tjekoslovakien", ["Tjeckoslovakien"])).toBe(true);
    expect(matches("Amsterdamm", ["Amsterdam"])).toBe(true);
    expect(matches("Venezia italien", ["Venezia"])).toBe(true);
    expect(matches("Kiruma", ["Kiruna"])).toBe(true);
    expect(matches("Toko", ["Tokyo"])).toBe(true);
  });
  it("men godkänner inte helt andra svar", () => {
    expect(matches("Rom", ["Rom"])).toBe(true);
    expect(matches("Ron", ["Rom"])).toBe(false);
    expect(matches("Oslo", ["Kiruna"])).toBe(false);
    expect(matches("Stockholm", ["Göteborg"])).toBe(false);
    expect(matches("Niger", ["Nigeria"])).toBe(false);
  });
  it("godkänner inte tomma svar", () => {
    expect(matches("   ", ["Rom"])).toBe(false);
  });
});

describe("frågebanken för de nya kategorierna", () => {
  it("flervalsfrågor har giltiga rätta svar", () => {
    for (const q of [...bank.brain, ...bank.trivia]) expect(q.options[q.correct], q.id).toBeDefined();
  });
  it("varje flagga har landets gräns, och mittpunkten ligger i landet", () => {
    const flags = bank.places.filter((p) => p.type === "flag");
    expect(flags.length).toBeGreaterThanOrEqual(20);
    expect(flags.filter((f) => !inCountry(f.country!, f.lat, f.lon)).map((f) => f.name)).toEqual([]);
  });
  it("Procenten har minst fyra frågor per nivå", () => {
    for (const level of [90, 50, 10, 1]) expect(bank.puzzles.filter((p) => p.level === level).length).toBeGreaterThanOrEqual(4);
  });
  it("ping-pong-ämnena har högst 50 möjliga svar", () => {
    for (const t of bank.topics) expect(t.answers.length, t.topic).toBeLessThanOrEqual(50);
  });
  it("svaren i ping-pong förväxlas inte med varandra", () => {
    for (const t of bank.topics) {
      const candidates = t.answers.map((a) => [a.text, ...(a.accept ?? [])]);
      candidates.forEach((variants, i) => {
        for (const v of variants) expect(bestMatch(v, candidates), `${t.id}: ${v}`).toBe(i);
      });
    }
  });

  it("Sport: elvor har elva spelare, idrottare har tre ledtrådar", () => {
    const ids = [...bank.sport.athletes, ...bank.sport.lineups, ...bank.sport.records].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of bank.sport.lineups) {
      const all = l.rows.flat();
      expect(all, l.id).toHaveLength(11);
      expect(new Set(all).size, l.id).toBe(11);
    }
    for (const r of bank.sport.records) expect(r.answer, r.id).toBeGreaterThan(0);
    for (const a of bank.sport.athletes) expect(a.clues, a.id).toHaveLength(3);
  });
});

describe("barnfrågorna", () => {
  it("har unika id:n, giltiga svar och räcker till en omgång i varje kategori", () => {
    const k = kidsBank;
    const ids = [...k.trivia, ...k.brain, ...k.events, ...k.finals, ...k.tiebreaks, ...k.topics, ...k.bids, ...k.ten, ...k.puzzles].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of [...k.trivia, ...k.brain, ...k.finals]) expect(q.options[q.correct], q.id).toBeDefined();
    for (const t of k.ten) expect(t.items, t.id).toHaveLength(10);
    for (const level of [90, 50, 10, 1]) expect(k.puzzles.filter((p) => p.level === level).length).toBeGreaterThanOrEqual(3);
    expect(k.places.filter((p) => p.type === "flag").length).toBeGreaterThanOrEqual(6);
    expect(k.places.filter((p) => p.type === "sight").length).toBeGreaterThanOrEqual(4);
    expect(k.places.filter((p) => !p.type).length).toBeGreaterThanOrEqual(6);
    expect(k.trivia.length).toBeGreaterThanOrEqual(40);
    expect(k.events.length).toBeGreaterThanOrEqual(20);
  });
});
