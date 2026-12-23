/**
 * Spelreglerna i Datten: kull sett uppifrån i ett rum med möbler, ramper och plattformar.
 * Servern räknar spelet och mobilerna kör samma kod för att rita rörelsen utan att vänta på nätet.
 * Längder i rutor, tid i sekunder.
 */
export const COLS = 10;
export const ROWS = 14;
export const DT = 1 / 60;
const RADIUS = 0.28;
export const RUN_SPEED = 3.6;
/** Den som har datten är lite snabbare än de andra. */
export const TAG_SPEED = 4.4;
export const REACH = 0.66;
export const LONG_REACH = 2.2;

// . golv  # möbel  1 2 plattform  ^v<> ramp upp från golvet  ( ramp från 1 till 2 åt vänster  * studsmatta  A B portaler
export const MAPS: { name: string; rows: string[] }[] = [
  {
    name: "Vardagsrummet",
    rows: ["A.........", ".##...*.#.", "........#.", "..1111....", "..1111<...", "..1##1....", "#.1111..#.", "..^.......", "......#...", ".*....#...", "...v.....#", "..11111...", "..11111<..", ".........B"],
  },
  {
    name: "Tornet",
    rows: ["A........#", "..#.......", ".....#..*.", ".1111111..", ".1111111<.", ".11222(1..", ".11222111.", ".1111111..", "..^.....#.", "..........", ".*..##....", "....##..#.", ".#........", "....#....B"],
  },
  {
    name: "Bron",
    rows: ["..*.......", ".......##.", ".1111..#..", ".1111<....", ".1111.....", "..11...#..", "A.11......", "..1111111.", "......111.", ".#...>111.", ".##...111.", "......^...", ".*......#.", "....#....B"],
  },
];

/** Åt vilket håll rampen går upp, och vilken nivå den börjar på. */
export const RAMP: Record<string, [number, number, number]> = {
  "^": [0, -1, 0],
  v: [0, 1, 0],
  "<": [-1, 0, 0],
  ">": [1, 0, 0],
  "(": [-1, 0, 1],
};
const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export type Booster = "fart" | "arm" | "spoke" | "byt" | "banan" | "puls" | "snurr";
export type RoomEvent = "morkt" | "is" | "vind" | "hopp";
export type Phase = "ready" | "play" | "boom" | "over";
export interface Input {
  x: number;
  y: number;
}

/** Tidsgränser i sekunder som räknar ner till 0. */
export const TIMERS = ["fast", "ghost", "arm", "dizzy", "slip", "freeze", "immune"] as const;

export interface Runner extends Record<(typeof TIMERS)[number], number> {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Åt vilket håll figuren styr just nu. */
  dx: number;
  dy: number;
  air: boolean;
  /** Står kvar på portalen som hen kom ut ur. */
  tp: boolean;
  out: boolean;
  bot: boolean;
  drop: number;
  dropT: number;
  think: number;
  goal: number;
  prey: number;
  stuck: number;
}

export type TagEvent =
  | { k: "it"; id: number; first?: boolean }
  | { k: "boom"; id: number; x: number; y: number; z: number }
  | { k: "box"; id: number; b: Booster }
  | { k: "event"; e: RoomEvent }
  | { k: "swap"; a: number; b: number }
  | { k: "portal"; id: number; x: number; y: number }
  | { k: "jump" | "slip"; id: number };

export interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Det som både servern och mobilen behöver för att räkna rörelser. */
export interface Room {
  map: number;
  it: number;
  phase: Phase;
  event: { k: RoomEvent; left: number; dx: number; dy: number } | null;
  p: Runner[];
}

export interface World extends Room {
  rand: () => number;
  t: number;
  left: number;
  fuse: number;
  boxes: Spot[];
  peels: (Spot & { by: number; t: number })[];
  nextEvent: number;
  lastEvent: string;
  boxT: number;
  ev: TagEvent[];
  /** Vinnaren först. Fylls på bakifrån allt eftersom någon åker ut. */
  order: number[];
}

function rng(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rutans tecken, eller X utanför rummet. */
export function tileAt(map: number, c: number, r: number): string {
  return c < 0 || r < 0 || c >= COLS || r >= ROWS ? "X" : MAPS[map].rows[r][c];
}

export function heightAt(map: number, x: number, y: number): number {
  const c = Math.floor(x);
  const r = Math.floor(y);
  const t = tileAt(map, c, r);
  if (t === "X") return 99;
  if (t === "#") return 1.3;
  if (t === "1" || t === "2") return Number(t);
  const q = RAMP[t];
  if (!q) return 0;
  const along = q[0] ? (q[0] > 0 ? x - c : 1 - x + c) : q[1] > 0 ? y - r : 1 - y + r;
  return q[2] + along;
}

const centre = (i: number) => ({ x: (i % COLS) + 0.5, y: Math.floor(i / COLS) + 0.5 });
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
const cellOf = (p: { x: number; y: number }) => clamp(Math.floor(p.y), ROWS - 1) * COLS + clamp(Math.floor(p.x), COLS - 1);

/** Gångavstånd mellan alla rutor. Ner kan man alltid hoppa, upp bara via ramper. */
export const NAV = MAPS.map(({ rows }, map) => {
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => i);
  const tiles = rows.join("");
  const local = cells.map((i) => {
    if (tiles[i] === "#") return [];
    const { x, y } = centre(i);
    return DIRS.filter(([dx, dy]) => {
      if ("X#".includes(tileAt(map, Math.floor(x) + dx, Math.floor(y) + dy))) return false;
      const rise = heightAt(map, x + dx * 0.501, y + dy * 0.501) - heightAt(map, x + dx * 0.499, y + dy * 0.499);
      return rise <= 0.4;
    }).map(([dx, dy]) => i + dx + dy * COLS);
  });
  // Den som kliver på en portal kommer ut vid den andra.
  const a = tiles.indexOf("A");
  const b = tiles.indexOf("B");
  const adj = local.slice();
  [adj[a], adj[b]] = [local[b], local[a]];
  const dist = cells.map((start) => {
    const d = cells.map(() => 99);
    const queue = [start];
    d[start] = 0;
    for (const at of queue)
      for (const n of adj[at])
        if (d[n] === 99) {
          d[n] = d[at] + 1;
          queue.push(n);
        }
    return d;
  });
  return { local, dist, a, b, floor: cells.filter((i) => ".12".includes(tiles[i])) };
});

export function newRunner(x = 0, y = 0): Runner {
  return {
    x, y, z: 0, vx: 0, vy: 0, vz: 0, dx: 0, dy: 0,
    air: false, tp: false, out: false, bot: false,
    fast: 0, ghost: 0, arm: 0, dizzy: 0, slip: 0, freeze: 0, immune: 0,
    drop: 0, dropT: 0, think: 0, goal: -1, prey: -1, stuck: 0,
  };
}

export function newWorld(map: number, players: number, seed: number): World {
  const rand = rng(seed);
  // Alla börjar på golvet, så långt från varandra som möjligt.
  const floor = NAV[map].floor.filter((i) => heightAt(map, centre(i).x, centre(i).y) === 0);
  const spots = [floor[Math.floor(rand() * floor.length)]];
  while (spots.length < players) {
    const gap = (i: number) => Math.min(...spots.map((s) => NAV[map].dist[s][i]));
    spots.push(floor.reduce((best, i) => (gap(i) > gap(best) ? i : best)));
  }
  const w: World = {
    map, rand, it: -1, phase: "ready", event: null,
    p: spots.map((i) => newRunner(centre(i).x, centre(i).y)),
    t: 0, left: 4, fuse: 0, boxes: [], peels: [], nextEvent: 0, lastEvent: "", boxT: 1, ev: [], order: [],
  };
  chooseIt(w);
  return w;
}

const alive = (w: World) => w.p.map((_, id) => id).filter((id) => !w.p[id].out);
const pickFrom = <T>(w: World, list: T[]): T => list[Math.floor(w.rand() * list.length)];

/** Tiden tills datten smäller: längre när många är kvar, och längst när bara två spelar. */
export function fuseFor(players: number, left: number): number {
  return players === 2 ? 30 : left >= 4 ? 25 : 20;
}

function chooseIt(w: World): void {
  const left = alive(w);
  w.it = pickFrom(w, left);
  w.fuse = fuseFor(w.p.length, left.length);
  w.p[w.it].freeze = 1;
  w.nextEvent = 5 + w.rand() * 2;
  w.event = null;
  w.ev.push({ k: "it", id: w.it, first: true });
}

const POINTS: [number, number][] = [
  [0, 0],
  [RADIUS, 0],
  [-RADIUS, 0],
  [0, RADIUS],
  [0, -RADIUS],
];

function shift(map: number, p: Runner, dx: number, dy: number): void {
  const blocked = (x: number, y: number) => heightAt(map, x, y) > p.z + 0.4;
  // Den som redan står lite i en kant (t.ex. efter ett hopp ner) ska inte fastna där.
  const ok = POINTS.every(
    ([a, b]) =>
      !blocked(p.x + a + dx, p.y + b + dy) ||
      ((a || b) && blocked(p.x + a, p.y + b) && heightAt(map, p.x + a + dx, p.y + b + dy) < 9),
  );
  if (ok) {
    p.x += dx;
    p.y += dy;
  } else {
    if (dx * p.vx > 0) p.vx *= 0.2;
    if (dy * p.vy > 0) p.vy *= 0.2;
  }
}

/** Ett steg (DT) för en figur: fart, väggar, höjd, studsmattor och portaler. */
export function moveRunner(room: Room, id: number, input: Input, ev?: TagEvent[]): void {
  const p = room.p[id];
  const { map, event } = room;
  for (const k of TIMERS) p[k] = Math.max(0, p[k] - DT);
  const len = Math.max(1, Math.hypot(input.x, input.y)) * (p.dizzy > 0 ? -1 : 1);
  p.dx = input.x / len;
  p.dy = input.y / len;
  const top = p.freeze > 0 ? 0 : (id === room.it ? TAG_SPEED : RUN_SPEED) * (p.fast > 0 ? 1.5 : 1);
  const grip = p.slip > 0 ? 0.8 : p.air ? 2 : event?.k === "is" ? 1.7 : 14;
  p.vx += (p.dx * top - p.vx) * grip * DT;
  p.vy += (p.dy * top - p.vy) * grip * DT;
  const c = Math.floor(p.x);
  const r = Math.floor(p.y);
  // Den som landar på en möbel glider av, så att ingen kan gömma sig där.
  if (tileAt(map, c, r) === "#" && !p.air) {
    const [a, b] = DIRS.find(([x, y]) => !"#X".includes(tileAt(map, c + x, r + y))) ?? [0, 1];
    p.vx = a * 3.4;
    p.vy = b * 3.4;
    p.slip = Math.max(p.slip, 0.35);
  }
  let mx = p.vx;
  let my = p.vy;
  if (event?.k === "vind" && p.freeze <= 0) {
    mx += event.dx * 1.7;
    my += event.dy * 1.7;
  }
  for (const [a, b] of POINTS)
    if ((a || b) && heightAt(map, p.x + a, p.y + b) > p.z + 0.4) {
      mx -= Math.sign(a) * 2.2;
      my -= Math.sign(b) * 2.2;
    }
  shift(map, p, mx * DT, 0);
  shift(map, p, 0, my * DT);

  const h = heightAt(map, p.x, p.y);
  if (p.air || p.z > h + 0.3) {
    if (!p.air) {
      p.air = true;
      p.vz = 0;
    }
    p.vz -= 16 * DT;
    p.z += p.vz * DT;
    if (p.z <= h && p.vz < 0) {
      p.z = h;
      p.vz = 0;
      p.air = false;
    }
  } else p.z = h;

  const t = tileAt(map, Math.floor(p.x), Math.floor(p.y));
  if (t === "*" && !p.air && p.freeze <= 0) {
    p.air = true;
    p.vz = 7.4;
    const v = Math.hypot(p.vx, p.vy);
    if (v > 0.5) {
      p.vx *= 4.6 / v;
      p.vy *= 4.6 / v;
    }
    ev?.push({ k: "jump", id });
  }
  if (t !== "A" && t !== "B") p.tp = false;
  else if (!p.tp && !p.air) {
    ev?.push({ k: "portal", id, x: p.x, y: p.y });
    Object.assign(p, centre(t === "A" ? NAV[map].b : NAV[map].a), { z: 0, tp: true, goal: -1 });
  }
}

function give(w: World, to: number, from: number): void {
  w.it = to;
  Object.assign(w.p[to], { freeze: 1, ghost: 0, fast: 0, arm: 0 });
  Object.assign(w.p[from], { immune: 1.5, arm: 0 });
  w.ev.push({ k: "it", id: to });
}

/** Lådans innehåll avgörs när den tas, och beror på om man jagar eller flyr. */
function openBox(w: World, id: number): void {
  const p = w.p[id];
  const others = alive(w).filter((o) => o !== id);
  const b: Booster = pickFrom<Booster>(w, id === w.it ? ["fart", "arm", "snurr", "fart"] : ["fart", "spoke", "byt", "banan", "puls", "snurr"]);
  if (b === "fart") p.fast = 3;
  if (b === "arm") p.arm = 5;
  if (b === "spoke") p.ghost = 3;
  if (b === "banan") {
    p.drop = 4;
    p.dropT = 0;
  }
  if (b === "snurr") for (const o of others) w.p[o].dizzy = 3;
  if (b === "puls")
    for (const q of others.map((o) => w.p[o])) {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 4) Object.assign(q, { vx: (dx / d) * 11, vy: (dy / d) * 11, slip: 0.7 });
    }
  if (b === "byt") {
    const other = pickFrom(w, others);
    const q = w.p[other];
    const place = ({ x, y, z, vz, air, tp }: Runner) => ({ x, y, z, vz, air, tp, goal: -1 });
    const [mine, theirs] = [place(p), place(q)];
    Object.assign(p, theirs, { immune: Math.max(0.8, p.immune) });
    Object.assign(q, mine, { immune: Math.max(0.8, q.immune) });
    w.ev.push({ k: "swap", a: id, b: other });
  }
  w.ev.push({ k: "box", id, b });
}

function startEvent(w: World): void {
  const all: RoomEvent[] = ["morkt", "is", "vind", "hopp"];
  // Datten hoppar aldrig precis innan tiden är slut.
  const k = pickFrom(w, all.filter((e) => e !== w.lastEvent && (e !== "hopp" || (w.fuse > 5 && w.p[w.it].freeze <= 0))));
  w.lastEvent = k;
  w.ev.push({ k: "event", e: k });
  if (k === "hopp") {
    give(w, pickFrom(w, alive(w).filter((id) => id !== w.it)), w.it);
    w.nextEvent = 7 + w.rand() * 3;
    return;
  }
  const [dx, dy] = pickFrom(w, DIRS);
  w.event = { k, left: k === "morkt" ? 6 : 5, dx, dy };
  w.nextEvent = w.event.left + 4 + w.rand() * 3;
}

function placeBox(w: World): void {
  w.boxT = 2.5;
  if (w.boxes.length >= 3) return;
  const { x, y } = centre(pickFrom(w, NAV[w.map].floor));
  if (w.boxes.some((b) => b.x === x && b.y === y)) return;
  if (w.p.some((p) => !p.out && Math.hypot(p.x - x, p.y - y) < 1.5)) return;
  w.boxes.push({ x, y, z: heightAt(w.map, x, y) });
}

/** Ett steg (DT) för hela rummet. inputs har en riktning per spelare, saknas den står figuren still. */
export function stepWorld(w: World, inputs: (Input | undefined)[]): void {
  if (w.phase === "over") return;
  w.t += DT;
  if (w.phase === "ready") {
    if ((w.left -= DT) <= 0) {
      w.phase = "play";
      w.p[w.it].freeze = 0.8;
    }
    return;
  }
  if (w.phase === "boom") {
    if ((w.left -= DT) <= 0) {
      const left = alive(w);
      if (left.length < 2) {
        w.order.unshift(left[0]);
        w.phase = "over";
        return;
      }
      w.phase = "play";
      chooseIt(w);
    }
  } else {
    if ((w.nextEvent -= DT) <= 0) startEvent(w);
    if (w.event && (w.event.left -= DT) <= 0) w.event = null;
    if ((w.fuse -= DT) <= 0) {
      const p = w.p[w.it];
      p.out = true;
      w.order.unshift(w.it);
      w.ev.push({ k: "boom", id: w.it, x: p.x, y: p.y, z: p.z });
      Object.assign(w, { it: -1, phase: "boom", left: 2.4, event: null, fuse: 0 });
    }
  }
  if ((w.boxT -= DT) <= 0) placeBox(w);

  for (const id of alive(w)) {
    const p = w.p[id];
    moveRunner(w, id, p.bot ? steer(w, id) : (inputs[id] ?? { x: 0, y: 0 }), w.ev);
    const near = (b: Spot, d: number) => Math.hypot(b.x - p.x, b.y - p.y) < d && Math.abs(b.z - p.z) < 0.6;
    if (w.phase === "play") {
      const box = w.boxes.findIndex((b) => near(b, 0.6));
      if (box >= 0) {
        w.boxes.splice(box, 1);
        openBox(w, id);
      }
    }
    if (p.drop > 0 && (p.dropT -= DT) <= 0 && !p.air) {
      p.drop--;
      p.dropT = 0.35;
      w.peels.push({ x: p.x, y: p.y, z: p.z, by: id, t: w.t });
    }
    if (p.ghost <= 0 && !p.air) {
      const peel = w.peels.findIndex((b) => (b.by !== id || w.t - b.t > 1.2) && near(b, 0.42));
      if (peel >= 0) {
        w.peels.splice(peel, 1);
        const v = Math.hypot(p.vx, p.vy) || 1;
        Object.assign(p, { slip: 0.9, vx: (p.vx / v) * 4.5, vy: (p.vy / v) * 4.5 });
        w.ev.push({ k: "slip", id });
      }
    }
  }
  w.peels = w.peels.filter((b) => w.t - b.t < 14);

  if (w.phase !== "play") return;
  const a = w.p[w.it];
  if (a.freeze > 0) return;
  const reach = REACH * (a.arm > 0 ? LONG_REACH : 1);
  const hit = alive(w).find((id) => {
    const q = w.p[id];
    return id !== w.it && q.immune <= 0 && q.ghost <= 0 && Math.abs(q.z - a.z) < 0.6 && Math.hypot(q.x - a.x, q.y - a.y) < reach;
  });
  if (hit !== undefined) give(w, hit, w.it);
}

/** Datorn styr den som tappat nätet, så att rundan inte står still. */
function steer(w: World, id: number): Input {
  const nav = NAV[w.map];
  const p = w.p[id];
  const me = cellOf(p);
  const from = nav.dist[me === nav.a ? nav.b : me === nav.b ? nav.a : me];
  const sees = (q: Runner) => w.event?.k !== "morkt" || Math.hypot(q.x - p.x, q.y - p.y) < 3.2;
  p.think -= DT;
  if (p.think <= 0 || p.goal < 0 || me === p.goal) {
    p.think = 0.22 + w.rand() * 0.25;
    if (id === w.it) {
      const targets = alive(w).filter((o) => o !== id && w.p[o].immune <= 0.4 && w.p[o].ghost <= 0.4 && sees(w.p[o]));
      const far = (o: number) => from[cellOf(w.p[o])] - (o === p.prey ? 2 : 0);
      p.prey = targets.length ? targets.reduce((b, o) => (far(o) < far(b) ? o : b)) : -1;
      p.goal = p.prey >= 0 ? cellOf(w.p[p.prey]) : pickFrom(w, nav.floor);
    } else {
      p.prey = -1;
      const hunter = w.it >= 0 && sees(w.p[w.it]) ? nav.dist[cellOf(w.p[w.it])] : null;
      let best = -Infinity;
      for (const g of nav.floor) {
        const mine = from[g];
        if (mine > 8) continue;
        const theirs = hunter ? hunter[g] : 6;
        let score = Math.min(theirs, 12) * 1.1 - mine * 0.35 + w.rand() * 3.5;
        if (hunter && theirs / TAG_SPEED < mine / RUN_SPEED + 0.15) score -= 9;
        if (w.boxes.some((b) => cellOf(b) === g)) score += 4;
        if (score > best) {
          best = score;
          p.goal = g;
        }
      }
    }
  }
  let to: { x: number; y: number };
  const prey = p.prey >= 0 ? w.p[p.prey] : null;
  if (prey && Math.hypot(prey.x - p.x, prey.y - p.y) < 1.3 && Math.abs(prey.z - p.z) < 0.6) to = prey;
  else {
    const next = nav.local[me];
    to = centre(next.length && me !== p.goal ? next.reduce((b, i) => (nav.dist[i][p.goal] < nav.dist[b][p.goal] ? i : b)) : p.goal);
    if (Math.abs(to.x - p.x) + Math.abs(to.y - p.y) > 2.2) to = centre(me);
  }
  p.stuck = Math.hypot(p.vx, p.vy) < 0.5 && p.freeze <= 0 ? p.stuck + DT : 0;
  if (p.stuck > 0.5) {
    p.stuck = 0;
    p.goal = -1;
    to = { x: (me % COLS) + w.rand(), y: Math.floor(me / COLS) + w.rand() };
  }
  const x = to.x - p.x;
  const y = to.y - p.y;
  const d = Math.hypot(x, y) * (p.dizzy > 0 && p.dizzy < 1.6 ? -1 : 1);
  return Math.abs(d) < 0.06 ? { x: 0, y: 0 } : { x: x / d, y: y / d };
}

// ---- Det som skickas till mobilerna, 20 gånger i sekunden ----

/** Platsen, farten och riktningen, sedan flaggor och nedräkningar i samma ordning som TIMERS. */
type RunnerRow = number[];

export interface Snapshot {
  t: number;
  map: number;
  it: number;
  phase: Phase;
  left: number;
  fuse: number;
  event: Room["event"];
  p: RunnerRow[];
  boxes: Spot[];
  peels: Spot[];
  ev: TagEvent[];
  /** Vilket av mobilens egna steg som servern har hunnit till, per spelare. -1: inget hört än. */
  ack: number[];
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;
const spot = ({ x, y, z }: Spot): Spot => ({ x: round3(x), y: round3(y), z: round3(z) });

export function pack(w: World, ack: number[]): Snapshot {
  return {
    t: round3(w.t),
    map: w.map,
    it: w.it,
    phase: w.phase,
    left: round3(w.left),
    fuse: round3(w.fuse),
    event: w.event && { ...w.event, left: round3(w.event.left) },
    p: w.p.map((p) => [p.x, p.y, p.z, p.vx, p.vy, p.vz, p.dx, p.dy, (p.air ? 1 : 0) + (p.tp ? 2 : 0) + (p.out ? 4 : 0), ...TIMERS.map((k) => p[k])].map(round3)),
    boxes: w.boxes.map(spot),
    peels: w.peels.map(spot),
    ev: w.ev,
    ack,
  };
}

export function unpackRunner(row: RunnerRow): Runner {
  const [x, y, z, vx, vy, vz, dx, dy, flags, ...timers] = row;
  const p = Object.assign(newRunner(x, y), { z, vx, vy, vz, dx, dy, air: !!(flags & 1), tp: !!(flags & 2), out: !!(flags & 4) });
  TIMERS.forEach((k, i) => (p[k] = timers[i]));
  return p;
}
