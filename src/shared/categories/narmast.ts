import { byId, captainTeam, endRound, fail, ms, pick, SECONDS, teamIds, type Ctx } from "../game";
import { inCountry } from "../countries";
import type { Bank, GameState, MapPin, MapPlace, NearRound, NearView } from "../types";

export const NEAR_PLACES = 5;
/** Blandningen i en omgång: städer och foton på sevärdheter. Sist kommer en fråga med tre flaggor. */
export const NEAR_MIX: Record<"place" | "sight", number> = { place: 3, sight: 2 };
export const NEAR_FLAGS = 3;

const typeOf = (p: MapPlace) => p.type ?? "place";

function round(s: GameState): NearRound {
  if (s.phase !== "round" || s.round?.kind !== "narmast") fail("Det är ingen kartomgång just nu.");
  return s.round;
}

/** Avstånd längs jordytan i km (haversine). */
export function distanceKm(a: MapPin, b: MapPin): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function startNear(s: GameState, ctx: Ctx): void {
  const places: string[] = [];
  for (const [type, n] of Object.entries(NEAR_MIX)) {
    const pool = ctx.bank.places.filter((p) => typeOf(p) === type);
    for (let i = 0; i < n && pool.length; i++) places.push(pick(pool, s, ctx, places).id);
  }
  while (places.length < NEAR_PLACES) places.push(pick(ctx.bank.places, s, ctx, places).id);
  // Blanda ordningen.
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(ctx.rand() * (i + 1));
    [places[i], places[j]] = [places[j], places[i]];
  }
  const flagPool = ctx.bank.places.filter((p) => typeOf(p) === "flag");
  const flags: string[] = [];
  for (let i = 0; i < NEAR_FLAGS && flagPool.length; i++) flags.push(pick(flagPool, s, ctx, flags).id);
  const pins: NearRound["pins"] = {};
  const flagPins: NonNullable<NearRound["flagPins"]> = {};
  for (const id of teamIds(s)) {
    pins[id] = places.map(() => null);
    flagPins[id] = null;
  }
  s.round = { kind: "narmast", places, index: 0, step: "place", pins, flags, flagPins };
  s.deadline = ctx.now + ms(SECONDS.nearPlace);
}

const total = (r: NearRound) => r.places.length + (r.flags?.length ? 1 : 0);
/** Är det flaggfrågan (sist i omgången)? */
export const isFlagStep = (r: NearRound) => !!r.flags?.length && r.index >= r.places.length;

const validPin = (p: MapPin) => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/** Flaggfrågan: kaptenen skickar en nål per flagga på en gång. */
export function nearFlagPins(s: GameState, playerId: string, pins: (MapPin | null)[], ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "place" || !isFlagStep(r)) fail("Det är inte flaggfrågan nu.");
  const teamId = captainTeam(s, playerId);
  r.flagPins ??= {};
  if (r.flagPins[teamId]) fail("Ni har redan låst era nålar.");
  if (!Array.isArray(pins) || pins.length !== r.flags!.length) fail("En nål per flagga.");
  const clean = pins.map((p) => (p && validPin(p) ? { lat: p.lat, lon: p.lon } : null));
  if (!clean.some(Boolean)) fail("Sätt minst en nål.");
  r.flagPins[teamId] = clean;
  if (teamIds(s).every((id) => r.flagPins?.[id])) result(s, r);
  void ctx;
}

/** Rätt satta flaggnålar per lag. */
export function flagHits(r: NearRound, bank: Bank): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of Object.keys(r.pins)) {
    const pins = r.flagPins?.[id] ?? [];
    out[id] = (r.flags ?? []).filter((fid, k) => {
      const f = byId(bank.places, fid);
      const p = pins[k];
      return !!p && !!f.country && inCountry(f.country, p.lat, p.lon);
    }).length;
  }
  return out;
}

/** Kaptenen sätter lagets nål. Nålen låses direkt. */
export function nearPin(s: GameState, playerId: string, lat: number, lon: number, ctx: Ctx): void {
  const r = round(s);
  if (r.step !== "place") fail("Det är inte dags att sätta nålen.");
  if (isFlagStep(r)) fail("Sätt en nål per flagga.");
  const teamId = captainTeam(s, playerId);
  if (!r.pins[teamId]) r.pins[teamId] = r.places.map(() => null);
  if (r.pins[teamId][r.index]) fail("Ni har redan satt er nål.");
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) fail("Ogiltig position.");
  r.pins[teamId][r.index] = { lat, lon };
  if (teamIds(s).every((id) => r.pins[id]?.[r.index])) result(s, r);
  void ctx;
}

function result(s: GameState, r: NearRound): void {
  r.step = "result";
  s.deadline = null;
}

/**
 * Lagen som vann en plats. Platser och foton: närmast vinner, lika avstånd (avrundat till km) delar.
 * Flaggor: alla lag som prickar rätt land vinner (oavgjort om flera gör det).
 */
export function placeWinners(r: NearRound, i: number, bank: Bank): string[] {
  const target = byId(bank.places, r.places[i]);
  if (target.type === "flag" && target.country) {
    return Object.entries(r.pins)
      .filter(([, pins]) => pins[i] && inCountry(target.country!, pins[i]!.lat, pins[i]!.lon))
      .map(([id]) => id);
  }
  let best = Infinity;
  let winners: string[] = [];
  for (const [id, pins] of Object.entries(r.pins)) {
    const pin = pins[i];
    if (!pin) continue;
    const km = Math.round(distanceKm(pin, target));
    if (km < best) {
      best = km;
      winners = [id];
    } else if (km === best) winners.push(id);
  }
  return winners;
}

/**
 * Placeringspoäng för en fråga: med N lag får närmast N, näst närmast N−1 och så vidare.
 * Lika placering delar poängen (båda får den högre). Flaggor: alla som prickar rätt land delar förstaplatsen.
 * Lag utan nål får 0.
 */
export function placePoints(r: NearRound, i: number, bank: Bank): Record<string, number> {
  const target = byId(bank.places, r.places[i]);
  const ids = Object.keys(r.pins);
  const n = ids.length;
  const key: Record<string, number> = {};
  for (const id of ids) {
    const pin = r.pins[id][i];
    if (!pin) continue;
    const km = Math.round(distanceKm(pin, target));
    // Rätt land i flaggfrågor räknas som avstånd 0.
    key[id] = target.type === "flag" && target.country && inCountry(target.country, pin.lat, pin.lon) ? -1 : km;
  }
  const out: Record<string, number> = {};
  for (const id of ids) {
    if (!(id in key)) {
      out[id] = 0;
      continue;
    }
    const better = Object.values(key).filter((k) => k < key[id]).length;
    out[id] = n - better;
  }
  return out;
}

/** Summan av placeringspoängen hittills i omgången. */
export function nearWins(r: NearRound, bank: Bank, upTo: number): Record<string, number> {
  const sum: Record<string, number> = {};
  for (const id of Object.keys(r.pins)) sum[id] = 0;
  for (let i = 0; i < Math.min(upTo, r.places.length); i++) for (const [id, p] of Object.entries(placePoints(r, i, bank))) sum[id] += p;
  return sum;
}

/**
 * Spelpoäng efter slutplaceringen i omgången. Skalan är vald för att ligga i nivå med andra
 * kategorier (en bra omgång ger där ungefär 3–8 poäng). Lika placering delar den högre poängen.
 */
export const NEAR_PLACE_POINTS = [6, 3, 1, 0];

/** Slutplaceringen på stad- och fotofrågorna ger 6/3/1/0, plus 1 poäng per rätt satt flaggnål. */
export function nearRoundPoints(r: NearRound, bank: Bank): Record<string, number> {
  const sum = nearWins(r, bank, r.places.length);
  const hits = flagHits(r, bank);
  const ids = Object.keys(sum);
  const out: Record<string, number> = {};
  for (const id of ids) {
    const better = ids.filter((x) => sum[x] > sum[id]).length;
    out[id] = (sum[id] > 0 ? (NEAR_PLACE_POINTS[better] ?? 0) : 0) + (hits[id] ?? 0);
  }
  return out;
}

export function nearRoundWinners(r: NearRound, bank: Bank): string[] {
  const pts = nearRoundPoints(r, bank);
  const best = Math.max(0, ...Object.values(pts));
  return best ? Object.keys(pts).filter((id) => pts[id] === best) : [];
}

export function nearDeadline(s: GameState, r: NearRound, ctx: Ctx): void {
  if (r.step === "place") return result(s, r);
  if (r.step === "result") {
    if (r.index + 1 >= total(r)) {
      r.step = "done";
      s.deadline = null;
      return;
    }
    r.index++;
    r.step = "place";
    s.deadline = ctx.now + ms(SECONDS.nearPlace);
    return;
  }
  endRound(s, "narmast", nearRoundPoints(r, ctx.bank), ctx);
}

export function nearView(r: NearRound, myTeam: string | null, bank: Bank): NearView {
  if (isFlagStep(r) && r.step !== "done") return flagView(r, myTeam, bank);
  const place = byId(bank.places, r.places[Math.min(r.index, r.places.length - 1)]);
  const placed: Record<string, boolean> = {};
  for (const [id, pins] of Object.entries(r.pins)) placed[id] = !!pins[r.index];
  const shown = r.step !== "place";
  const pins: NonNullable<NearView["result"]>["pins"] = {};
  if (shown) {
    for (const [id, p] of Object.entries(r.pins)) {
      const pin = p[r.index];
      pins[id] = pin
        ? {
            pin,
            km: Math.round(distanceKm(pin, place)),
            ...(place.type === "flag" && place.country ? { inCountry: inCountry(place.country, pin.lat, pin.lon) } : {}),
          }
        : null;
    }
  }
  return {
    kind: "narmast",
    step: r.step,
    index: r.index,
    total: total(r),
    place: {
      type: typeOf(place),
      name: typeOf(place) === "place" || shown ? place.name : undefined,
      hint: typeOf(place) === "place" || shown ? place.hint : undefined,
      flag: place.flag,
      image: place.image ? `/api/image/${place.id}` : undefined,
      credit: shown ? place.image : undefined,
    },
    placed,
    myPin: myTeam ? (r.pins[myTeam]?.[r.index] ?? null) : null,
    // På slutskärmen är omgången förbi sista platsen, så där finns inget enskilt svar att visa.
    result: shown && r.step !== "done" ? { target: { lat: place.lat, lon: place.lon }, pins, winners: placeWinners(r, r.index, bank), points: placePoints(r, r.index, bank) } : undefined,
    wins: nearWins(r, bank, shown ? r.index + 1 : r.index),
    roundWinners: r.step === "done" ? nearRoundWinners(r, bank) : undefined,
    flagHits: r.step === "done" ? flagHits(r, bank) : undefined,
    roundPoints: r.step === "done" ? nearRoundPoints(r, bank) : undefined,
  };
}

function flagView(r: NearRound, myTeam: string | null, bank: Bank): NearView {
  const shown = r.step === "result";
  const flags = (r.flags ?? []).map((id) => byId(bank.places, id));
  const placed: Record<string, boolean> = {};
  for (const id of Object.keys(r.pins)) placed[id] = !!r.flagPins?.[id];
  let flagResult: NearView["flagResult"];
  if (shown) {
    const pins: NonNullable<NearView["flagResult"]>["pins"] = {};
    for (const id of Object.keys(r.pins)) {
      pins[id] = flags.map((f, k) => {
        const p = r.flagPins?.[id]?.[k];
        return p ? { pin: p, inCountry: !!f.country && inCountry(f.country, p.lat, p.lon) } : null;
      });
    }
    flagResult = { targets: flags.map((f) => ({ lat: f.lat, lon: f.lon })), pins, hits: flagHits(r, bank) };
  }
  return {
    kind: "narmast",
    step: r.step,
    index: r.index,
    total: total(r),
    place: { type: "flag" },
    placed,
    myPin: null,
    wins: nearWins(r, bank, r.places.length),
    flags: flags.map((f) => ({ flag: f.flag ?? "🏳️", name: shown ? f.name : undefined })),
    myFlagPins: myTeam ? (r.flagPins?.[myTeam] ?? null) : null,
    flagResult,
  };
}
