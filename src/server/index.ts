import { DurableObject } from "cloudflare:workers";
import { routePartykitRequest, Server, type Connection } from "partyserver";
import { bankFor } from "../shared/bank";
import { finishTagHeat, liveTag, tagMap, tagTeamOf } from "../shared/categories/datten";
import { isRunning } from "../shared/categories/hinderbana";
import { applyAction, createGame, dropRemovedCategories, GameError, tick, viewFor, type Ctx } from "../shared/game";
import { DT, newWorld, pack, stepWorld, type Input, type World } from "../shared/tag";
import type { Action, GameState, ServerMessage, View } from "../shared/types";

interface Env {
  Game: DurableObjectNamespace<Game>;
  History: DurableObjectNamespace<History>;
}

/**
 * Minnet över alla spel: vilka frågor som spelats och när. Frågor som spelats
 * nyligen hamnar sist i slumpningen i nästa spel. En enda instans ("alla").
 */
export class History extends DurableObject<Env> {
  private async played(): Promise<Record<string, number>> {
    return (await this.ctx.storage.get<Record<string, number>>("played")) ?? {};
  }
  async recent(): Promise<Record<string, number>> {
    return this.played();
  }
  /** Röster på kategorierna: en per spelare, kategori och spel. */
  async vote(key: string, value: number): Promise<Record<string, { up: number; down: number }>> {
    const votes = (await this.ctx.storage.get<Record<string, number>>("votes")) ?? {};
    if (value === 1 || value === -1) votes[key] = value;
    else delete votes[key];
    await this.ctx.storage.put("votes", votes);
    return tally(votes);
  }
  async voteTotals(): Promise<Record<string, { up: number; down: number }>> {
    return tally((await this.ctx.storage.get<Record<string, number>>("votes")) ?? {});
  }
  async add(ids: string[], at: number): Promise<void> {
    if (!ids.length) return;
    const played = await this.played();
    for (const id of ids) played[id] = at;
    await this.ctx.storage.put("played", played);
  }
}

/** Räknar ihop röster per kategori (nyckeln slutar på ":kategori"). */
function tally(votes: Record<string, number>): Record<string, { up: number; down: number }> {
  const out: Record<string, { up: number; down: number }> = {};
  for (const [key, v] of Object.entries(votes)) {
    const cat = key.slice(key.lastIndexOf(":") + 1);
    out[cat] ??= { up: 0, down: 0 };
    if (v > 0) out[cat].up++;
    else out[cat].down++;
  }
  return out;
}

/** Hur länge spelrummet återanvänder sin kopia av historiken. */
const HISTORY_REFRESH_MS = 60 * 1000;

/** Så länge kan en löpares mobil vara tyst innan datorn tar över. Mobilen hör annars av sig fem gånger i sekunden. */
const TAG_SILENT_MS = 1000;

/** Rummet i Datten räknas och skickas så här ofta. */
const TAG_TICK_MS = 50;

/** En pågående runda i Datten. Finns bara i minnet: skulle servern starta om börjar rundan om. */
interface LiveTag {
  startAt: number;
  teams: string[];
  world: World;
  timer: ReturnType<typeof setInterval>;
  last: number;
  /** Senaste riktningen från varje löpare, och vilket av mobilens steg rummet har hunnit till. */
  inputs: (Input | undefined)[];
  ack: number[];
  /** När servern senast hörde av varje löpare. */
  heard: number[];
}

const STORAGE_KEY = "game";
/** Spel som inte rörts på ett dygn rensas bort. */
const IDLE_CLEANUP_MS = 24 * 60 * 60 * 1000;

/** Ett spelrum per spelkod. Rummet äger hela spelets tillstånd, timers och hemliga svar. */
export class Game extends Server<Env> {
  state: GameState | null = null;
  private recent: Record<string, number> = {};
  private recentAt = 0;
  private live: LiveTag | null = null;
  private voteTotals: View["voteTotals"] = undefined;
  /**
   * Alla anslutningar. PartyServers egen lista har en plats per spelare: när en mobil
   * återansluter och den gamla anslutningen dör först efteråt försvinner den nya ur listan,
   * och spelaren får inga fler uppdateringar.
   */
  private conns = new Set<Connection>();

  async onStart() {
    const saved = await this.ctx.storage.get<GameState>(STORAGE_KEY);
    this.state = saved ? dropRemovedCategories(saved, Date.now()) : null;
  }

  private openConnections(): Connection[] {
    return [...this.conns].filter((c) => c.readyState === WebSocket.OPEN);
  }

  private history() {
    return this.env.History.get(this.env.History.idFromName("alla"));
  }

  /** Hämtar vilka frågor som spelats i tidigare spel (fel här får aldrig stoppa spelet). */
  private async loadRecent() {
    if (Date.now() - this.recentAt < HISTORY_REFRESH_MS) return;
    try {
      this.recent = await this.history().recent();
      this.recentAt = Date.now();
    } catch {
      // Spela vidare utan historik.
    }
  }

  /** Sparar frågor som just valts i det här spelet. */
  private async saveRecent(before: number) {
    const fresh = this.state?.used.slice(before) ?? [];
    if (!fresh.length) return;
    const now = Date.now();
    for (const id of fresh) this.recent[id] = now;
    try {
      await this.history().add(fresh, now);
    } catch {
      // Inte kritiskt.
    }
  }

  private ctxNow(): Ctx {
    return { now: Date.now(), rand: Math.random, bank: bankFor(this.state), recent: this.recent };
  }

  private send(conn: Connection, msg: ServerMessage) {
    conn.send(JSON.stringify(msg));
  }

  private viewFor(playerId: string, now: number): View {
    const view = viewFor(this.state!, playerId, bankFor(this.state), now);
    if (this.state!.phase === "finished") view.voteTotals = this.voteTotals ?? {};
    return view;
  }

  private broadcastState() {
    this.syncTag();
    if (!this.state) return;
    const now = Date.now();
    for (const conn of this.openConnections()) {
      this.send(conn, { type: "state", build: __BUILD__, view: this.viewFor(conn.id, now) });
    }
  }

  /** Hämtar eller uppdaterar rösterna från alla spel (fel här får aldrig stoppa spelet). */
  private async syncVotes(action: Action | null, playerId: string) {
    if (this.state?.phase !== "finished") return;
    try {
      if (action?.type === "voteCategory") {
        const key = `${this.state.code}-${this.state.startedAt ?? 0}:${playerId}:${action.category}`;
        this.voteTotals = await this.history().vote(key, action.vote);
      } else if (!this.voteTotals) {
        this.voteTotals = await this.history().voteTotals();
      }
    } catch {
      // Spela vidare utan röstsiffror.
    }
  }

  private async save() {
    if (!this.state) return;
    await this.ctx.storage.put(STORAGE_KEY, this.state);
    const next = this.state.deadline ?? this.state.updatedAt + IDLE_CLEANUP_MS;
    await this.ctx.storage.setAlarm(next);
  }

  private setConnected(playerId: string, connected: boolean) {
    const p = this.state?.players.find((x) => x.id === playerId);
    if (!p || p.connected === connected) return false;
    p.connected = connected;
    return true;
  }

  async onConnect(conn: Connection) {
    this.conns.add(conn);
    if (!this.state) return this.send(conn, { type: "notFound" });
    if (this.setConnected(conn.id, true)) {
      await this.save();
      this.broadcastState();
    } else {
      await this.syncVotes(null, conn.id);
      this.send(conn, { type: "state", build: __BUILD__, view: this.viewFor(conn.id, Date.now()) });
    }
  }

  async onMessage(conn: Connection, raw: string | ArrayBuffer | ArrayBufferView) {
    let action: Action;
    try {
      action = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw as ArrayBuffer));
    } catch {
      return this.send(conn, { type: "error", message: "Felaktigt meddelande." });
    }
    if (action.type === "tagInput") return this.tagInput(conn, action.n, action.x, action.y);
    if (action.type === "hurdleJump") return this.relayJump(conn, action.at, action.cut);
    const ctx = this.ctxNow();

    if (action.type === "join") {
      if (!this.state) {
        if (!action.create) return this.send(conn, { type: "notFound" });
        this.state = createGame(this.name, ctx.now);
      } else if (action.create && !this.state.players.some((p) => p.id === conn.id)) {
        // Koden används redan av ett annat spel.
        return this.send(conn, { type: "error", message: "CODE_TAKEN" });
      }
    }
    if (!this.state) return this.send(conn, { type: "notFound" });

    await this.loadRecent();
    const before = this.state.used.length;
    try {
      this.state = applyAction(this.state, conn.id, action, { ...ctx, recent: this.recent });
    } catch (e) {
      if (e instanceof GameError) return this.send(conn, { type: "error", message: e.message });
      throw e;
    }
    await this.saveRecent(Math.min(before, this.state.used.length));
    if (this.state.phase !== "finished") this.voteTotals = undefined;
    await this.syncVotes(action, conn.id);
    await this.save();
    this.broadcastState();
  }

  /** Startar rummet i Datten när en runda börjar, och stänger det när den är slut eller avbruten. */
  private syncTag() {
    const r = liveTag(this.state);
    if (this.live?.startAt === r?.startAt) return;
    if (this.live) clearInterval(this.live.timer);
    this.live = null;
    if (!r) return;
    const teams = Object.keys(r.lineup);
    this.live = {
      startAt: r.startAt,
      teams,
      world: newWorld(tagMap(r), teams.length, r.seed),
      timer: setInterval(() => void this.tickTag(), TAG_TICK_MS),
      last: Date.now(),
      inputs: [],
      ack: teams.map(() => -1),
      heard: teams.map(() => Date.now()),
    };
  }

  private async tickTag() {
    const live = this.live;
    const r = liveTag(this.state);
    if (!live || r?.startAt !== live.startAt) return this.syncTag();
    const { world, teams } = live;
    const now = Date.now();
    // Den som tappat nätet styrs av datorn tills hen är tillbaka, i stället för att springa vidare åt samma håll.
    teams.forEach((id, i) => {
      const connected = this.state!.players.find((p) => p.id === r.lineup[id][r.heat])?.connected;
      world.p[i].bot = !connected || (world.phase !== "ready" && now - live.heard[i] > TAG_SILENT_MS);
    });
    // Har servern stått still en stund hoppar rummet inte ikapp allt på en gång.
    const steps = Math.min(15, Math.floor((now - live.last) / 1000 / DT));
    live.last = steps === 15 ? now : live.last + steps * DT * 1000;
    for (let i = 0; i < steps; i++) {
      stepWorld(world, live.inputs);
      live.ack = live.ack.map((n) => (n < 0 ? n : n + 1));
    }
    const message = JSON.stringify({ type: "tag", snap: pack(world, live.ack) } satisfies ServerMessage);
    world.ev = [];
    for (const conn of this.openConnections()) conn.send(message);
    if (world.phase !== "over") return;
    finishTagHeat(this.state!, world.order.map((i) => teams[i]));
    this.syncTag();
    await this.save();
    this.broadcastState();
  }

  private tagInput(conn: Connection, n: number, x: number, y: number) {
    const r = liveTag(this.state);
    const teamId = r && tagTeamOf(r, conn.id);
    if (!this.live || !teamId || ![n, x, y].every(Number.isFinite)) return;
    const i = this.live.teams.indexOf(teamId);
    this.live.inputs[i] = { x, y };
    this.live.ack[i] = n;
    this.live.heard[i] = Date.now();
  }

  /** Hinderbanans hopp skickas direkt till de andra mobilerna, utan att spelet sparas. */
  private relayJump(conn: Connection, at: number, cut: number | null) {
    const teamId = this.state && isRunning(this.state, conn.id);
    if (!teamId || !Number.isInteger(at) || (cut !== null && !Number.isInteger(cut))) return;
    for (const c of this.openConnections()) if (c.id !== conn.id) this.send(c, { type: "hurdleJump", teamId, at, cut });
  }

  async onClose(conn: Connection) {
    this.conns.delete(conn);
    const stillHere = this.openConnections().some((c) => c.id === conn.id);
    if (!stillHere && this.setConnected(conn.id, false)) {
      await this.save();
      this.broadcastState();
    }
  }

  async onAlarm() {
    if (!this.state) this.state = (await this.ctx.storage.get<GameState>(STORAGE_KEY)) ?? null;
    if (!this.state) return;
    const now = Date.now();
    if (this.state.deadline === null && now - this.state.updatedAt >= IDLE_CLEANUP_MS) {
      await this.ctx.storage.deleteAll();
      this.state = null;
      return;
    }
    await this.loadRecent();
    const before = this.state.used.length;
    this.state = tick(this.state, this.ctxNow());
    await this.saveRecent(Math.min(before, this.state.used.length));
    await this.syncVotes(null, "");
    await this.save();
    this.broadcastState();
  }
}

/**
 * Resans bild under ledtrådarna hämtas via servern, så att filnamnet (som ofta
 * innehåller resmålets namn) inte syns i mobilen.
 */
async function tripImage(id: string): Promise<Response> {
  const bank = bankFor(null);
  const trip = bank.trips.find((t) => t.id === id) ?? bank.places.find((p) => p.id === id);
  if (!trip?.image) return new Response("Hittades inte", { status: 404 });
  const res = await fetch(trip.image.url, {
    headers: { "User-Agent": "Quizmappa/1.0 (https://www.mediawiki.org/wiki/API:Etiquette)" },
    cf: { cacheTtl: 60 * 60 * 24 * 7, cacheEverything: true },
  }).catch(() => null);
  if (!res || !res.ok) return new Response("Bilden kunde inte hämtas", { status: 502 });
  return new Response(res.body, {
    headers: { "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg", "Cache-Control": "public, max-age=86400" },
  });
}

/**
 * Skarpare satellitbild när man zoomar: NASA GIBS (Blue Marble, public domain) i EPSG:4326,
 * 512×512-rutor. Hämtas via oss så att de cachas och kan läsas i canvas utan CORS-problem.
 */
async function earthTile(z: number, y: number, x: number): Promise<Response> {
  const span = 288 / 2 ** z;
  if (z < 0 || z > 7 || y < 0 || x < 0 || y >= Math.ceil(180 / span) || x >= Math.ceil(360 / span))
    return new Response("Hittades inte", { status: 404 });
  // Prova några varianter av adressen (tidsfältet och filändelsen skiljer mellan lager).
  const base = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best";
  const urls = [
    `${base}/BlueMarble_ShadedRelief_Bathymetry/default/default/500m/${z}/${y}/${x}.jpeg`,
    `${base}/BlueMarble_ShadedRelief_Bathymetry/default/500m/${z}/${y}/${x}.jpeg`,
    `${base}/BlueMarble_ShadedRelief_Bathymetry/default/default/500m/${z}/${y}/${x}.jpg`,
    `${base}/BlueMarble_NextGeneration/default/default/500m/${z}/${y}/${x}.jpeg`,
  ];
  let res: Response | null = null;
  for (const url of urls) {
    res = await fetch(url, { cf: { cacheTtl: 60 * 60 * 24 * 30, cacheEverything: true } }).catch(() => null);
    if (res?.ok && (res.headers.get("Content-Type") ?? "").startsWith("image/")) break;
    res = null;
  }
  if (!res) return new Response("Rutan kunde inte hämtas", { status: 502 });
  return new Response(res.body, {
    headers: { "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg", "Cache-Control": "public, max-age=2592000, immutable" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/(?:trip-image|image)\/([a-z0-9-]+)$/);
    if (m) return tripImage(m[1]);
    const t = url.pathname.match(/^\/api\/tile\/(\d)\/(\d+)\/(\d+)$/);
    if (t) return earthTile(Number(t[1]), Number(t[2]), Number(t[3]));
    return (await routePartykitRequest(request, env)) || new Response("Hittades inte", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
