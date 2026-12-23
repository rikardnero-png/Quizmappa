/**
 * Reglerna i Knuffrummen, delade av servern och mobilen. Rummen ritas som text:
 * # vägg, D dörr, @ kartnål, $ resväska, . platta. Dragen är en sträng av u, d, l och r.
 */
export type Dir = "u" | "d" | "l" | "r";
export const DIRS: Record<Dir, [number, number]> = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
const DIR_KEYS = Object.keys(DIRS) as Dir[];

export interface PushRoom {
  w: number;
  h: number;
  wall: boolean[];
  goals: number[];
  door: number;
  boxes: number[];
  pin: number;
  dir: Dir;
  /** Nålen har gått ut genom dörren. */
  out: boolean;
}

export type StepResult = "walk" | "push" | "out" | null;

export function loadRoom(rows: string[]): PushRoom {
  const cells = [...rows.join("")];
  const all = (ch: string) => cells.flatMap((c, i) => (c === ch ? [i] : []));
  return {
    w: rows[0].length,
    h: rows.length,
    wall: cells.map((c) => c === "#" || c === "D"),
    goals: all("."),
    door: cells.indexOf("D"),
    boxes: all("$"),
    pin: cells.indexOf("@"),
    dir: "d",
    out: false,
  };
}

export const delta = (r: PushRoom, d: Dir) => DIRS[d][0] + DIRS[d][1] * r.w;
export const isOpen = (r: PushRoom) => r.goals.every((g) => r.boxes.includes(g));

/** Tar ett steg och ändrar rummet. Svarar null om det tog stopp. */
export function step(r: PushRoom, dir: Dir): StepResult {
  if (r.out) return null;
  const d = delta(r, dir);
  const to = r.pin + d;
  r.dir = dir;
  if (to === r.door) {
    if (!isOpen(r)) return null;
    r.pin = to;
    r.out = true;
    return "out";
  }
  if (r.wall[to]) return null;
  const box = r.boxes.indexOf(to);
  if (box >= 0) {
    if (r.wall[to + d] || r.boxes.includes(to + d)) return null;
    r.boxes[box] = to + d;
  }
  r.pin = to;
  return box >= 0 ? "push" : "walk";
}

/** Spelar upp en hel dragsträng från början. Svarar null om något drag är ogiltigt. */
export function replay(rows: string[], moves: string): PushRoom | null {
  const r = loadRoom(rows);
  for (const m of moves) if (!Object.hasOwn(DIRS, m) || !step(r, m as Dir)) return null;
  return r;
}

/** En väska i ett hörn utan platta går aldrig att få loss. */
export function cornered(r: PushRoom, box: number): boolean {
  return !r.goals.includes(box) && (r.wall[box - r.w] || r.wall[box + r.w]) && (r.wall[box - 1] || r.wall[box + 1]);
}

/** Kortaste vägen till en ruta utan att knuffa något. Tom sträng om den inte går att nå. */
export function pathTo(r: PushRoom, target: number): string {
  const paths = new Map([[r.pin, ""]]);
  const queue = [r.pin];
  for (const cell of queue) {
    if (cell === target) return paths.get(cell)!;
    for (const d of DIR_KEYS) {
      const next = cell + delta(r, d);
      if (paths.has(next) || r.boxes.includes(next)) continue;
      if (r.wall[next] && !(next === r.door && isOpen(r))) continue;
      paths.set(next, paths.get(cell)! + d);
      queue.push(next);
    }
  }
  return "";
}
