import type { Hurdle } from "../../shared/hurdle";

/** Ritar Hinderbanan i Kvällsneons färger. Bilden är alltid 480 enheter bred, så alla ser lika långt fram. */
export const VIEW_W = 480;
export const PLAYER_X = 112;
const COLORS = ["#e978c8", "#6fd6e4", "#eeaa6c", "#8b7bff"];
const INK = "#f4f3ff";
const DARK = "#14122a";

export interface Figure {
  x: number;
  y: number;
  color: string;
  tick: number;
  alpha: number;
  squash?: number;
  dead?: boolean;
}
export interface Scene {
  height: number;
  now: number;
  /** Banans läge i bildens vänsterkant. */
  cam: number;
  track: Hurdle[];
  flags: { x: number; color: string; label: string }[];
  figures: Figure[];
  calm: boolean;
}

type G = CanvasRenderingContext2D;
const mod = (a: number, b: number) => ((a % b) + b) % b;

function box(g: G, x: number, y: number, w: number, h: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
  g.fill();
}

function disc(g: G, x: number, y: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

function shape(g: G, fill: string, points: number[]) {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.fill();
}

function globe(g: G, cam: number, gy: number) {
  const x = 366;
  const r = 66;
  const y = Math.max(r + 14, gy - 170);
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  const f = g.createLinearGradient(0, y - r, 0, y + r);
  f.addColorStop(0, "#3a2a5c");
  f.addColorStop(1, "#1b2145");
  g.fillStyle = f;
  g.fill();
  g.clip();
  g.strokeStyle = "#6fd6e455";
  g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const k = Math.sin(mod(cam * 0.0006 + (i * Math.PI) / 6, Math.PI) - Math.PI / 2);
    const a = k < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.beginPath();
    g.ellipse(x, y, Math.abs(k) * r, r, 0, a, a + Math.PI);
    g.stroke();
  }
  for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) {
    g.beginPath();
    g.moveTo(x - r, y + k * r);
    g.lineTo(x + r, y + k * r);
    g.stroke();
  }
  g.restore();
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.strokeStyle = "#e978c8";
  g.lineWidth = 3;
  g.stroke();
}

function ridge(g: G, cam: number, gy: number, depth: number, base: number, amp: number, size: number, fill: string, line: string) {
  g.beginPath();
  g.moveTo(-4, gy);
  for (let i = -4; i <= VIEW_W + 8; i += 8) {
    const u = (i + cam * depth) / size;
    g.lineTo(i, gy - base - amp * (Math.sin(u) + 0.5 * Math.sin(u * 2.3 + 1) + 0.25 * Math.sin(u * 5.1)));
  }
  g.lineTo(VIEW_W + 8, gy);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = 2;
  g.stroke();
}

/** Kartnålen med ben. */
function pin(g: G, gy: number, f: Figure) {
  const air = f.y > 0.5;
  g.save();
  g.globalAlpha = f.alpha;
  g.translate(f.x, gy - f.y);
  if (f.dead) g.rotate(-1.15);
  const p = f.tick * 0.16;
  const legs = air ? [0.9, -0.7] : [Math.sin(p), Math.sin(p + Math.PI)];
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.lineCap = "round";
  legs.forEach((k, i) => {
    const fy = air ? -3 : -Math.max(0, Math.cos(p + i * Math.PI)) * 5 - 2;
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(k * 9, fy);
    g.lineTo(k * 9 + 4, fy);
    g.stroke();
  });
  const sq = f.squash ?? 0;
  g.scale(1 + sq * 0.22, 1 - sq * 0.22);
  g.rotate(air ? -0.1 : 0.08);
  g.fillStyle = f.color;
  g.beginPath();
  g.moveTo(0, -8);
  g.bezierCurveTo(-5, -17, -15, -22, -15, -33);
  g.arc(0, -33, 15, Math.PI, 0);
  g.bezierCurveTo(15, -22, 5, -17, 0, -8);
  g.fill();
  g.fillStyle = "#ffffff55";
  g.beginPath();
  g.ellipse(-7, -40, 3, 5, 0.6, 0, 7);
  g.fill();
  for (const e of [1, 10]) {
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(e, -34, 4.2, 5.5, 0, 0, 7);
    g.fill();
    if (f.dead) box(g, e - 3, -35, 6, 2, 0, DARK);
    else disc(g, e + 1.4, -33.5, 2.3, DARK);
  }
  g.restore();
}

function hurdle(g: G, o: Hurdle, x: number, gy: number, now: number, calm: boolean) {
  const c = COLORS[o.c % 4];
  const y = gy - o.b - o.h;
  if (o.k === "bok") {
    const n = o.h > 30 ? 3 : 2;
    const h = o.h / n;
    for (let i = 0; i < n; i++) {
      const off = [0, 5, 2][i];
      const w = o.w - [0, 8, 5][i];
      const yy = gy - h * (i + 1);
      box(g, x + off, yy, w, h - 1, 3, COLORS[(o.c + i) % 4]);
      box(g, x + off + w - 9, yy + 3, 9, h - 7, 1, INK);
      box(g, x + off + 6, yy, 4, h - 1, 0, "#0d0f1f55");
    }
  } else if (o.k === "penna") {
    const m = x + o.w / 2;
    shape(g, "#f3d9b8", [m, y, x + o.w, y + 16, x, y + 16]);
    shape(g, DARK, [m, y, m + 3, y + 6, m - 3, y + 6]);
    box(g, x, y + 15, o.w, o.h - 24, 0, c);
    box(g, x + 4, y + 15, 4, o.h - 24, 0, "#ffffff40");
    box(g, x, gy - 10, o.w, 10, 2, INK);
  } else if (o.k === "klocka") {
    const cx = x + o.w / 2 + (calm ? 0 : Math.sin(now / 40) * 1.2);
    const cy = gy - 19;
    disc(g, cx - 11, cy - 16, 6, INK);
    disc(g, cx + 11, cy - 16, 6, INK);
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 9, cy + 10);
    g.lineTo(cx - 13, gy - 2);
    g.moveTo(cx + 9, cy + 10);
    g.lineTo(cx + 13, gy - 2);
    g.stroke();
    disc(g, cx, cy, 17, c);
    disc(g, cx, cy, 12, INK);
    g.strokeStyle = DARK;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx, cy - 8);
    g.lineTo(cx, cy);
    g.lineTo(cx + 6, cy + 3);
    g.stroke();
  } else if (o.k === "plan") {
    shape(g, INK, [x, y + 13, x + o.w, y, x + o.w - 9, y + 12]);
    shape(g, "#b9b8d8", [x, y + 13, x + o.w - 9, y + 12, x + o.w - 13, y + 21]);
  }
}

export function drawScene(g: G, s: Scene): void {
  const { height: H, cam, now, calm } = s;
  const gy = H - 62;
  const sky = g.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, "#12132a");
  sky.addColorStop(0.5, "#1a1638");
  sky.addColorStop(1, "#3a2352");
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW_W, gy + 1);
  for (let i = 0; i < 24; i++) {
    const size = i % 7 ? 2 : 3;
    box(g, mod(i * 137.5 - cam * 0.02, VIEW_W), (i * 73) % Math.max(1, gy - 90), size, size, 0, "#f4f3ff66");
  }
  globe(g, cam, gy);
  ridge(g, cam, gy, 0.08, 54, 20, 92, "#251d49", "#8b7bff66");
  ridge(g, cam, gy, 0.2, 24, 13, 58, "#1b1a3c", "#6fd6e44d");

  g.fillStyle = "#13142b";
  g.fillRect(0, gy, VIEW_W, H - gy);
  g.strokeStyle = "#8b7bff38";
  g.lineWidth = 1.5;
  for (let i = -3; i < 14; i++) {
    const x = i * 48 - mod(cam, 48);
    g.beginPath();
    g.moveTo(x, gy);
    g.lineTo(240 + (x - 240) * 1.5, H);
    g.stroke();
  }

  const seen = s.track.filter((o) => o.x + o.w > cam - 60 && o.x < cam + VIEW_W + 20);
  // Marken, med hål i.
  let from = 0;
  const ground = (to: number) => {
    if (to > from) {
      box(g, from, gy - 4, to - from, 12, 0, "#6fd6e42e");
      box(g, from, gy, to - from, 4, 0, "#6fd6e4");
    }
  };
  for (const o of seen) {
    if (o.k !== "hal") continue;
    const x = o.x - cam;
    ground(x);
    box(g, x, gy - 1, o.w, H - gy + 1, 0, "#05060d");
    box(g, x - 4, gy, 4, 18, 0, "#eeaa6c");
    box(g, x + o.w, gy, 4, 18, 0, "#eeaa6c");
    from = x + o.w;
  }
  ground(VIEW_W);

  for (const o of seen) if (o.k !== "hal") hurdle(g, o, o.x - cam, gy, now, calm);
  for (const f of s.flags) {
    const x = f.x - cam;
    if (x < -40 || x > VIEW_W + 40) continue;
    box(g, x - 1, gy - 132, 2, 132, 0, f.color);
    box(g, x - 28, gy - 154, 56, 24, 8, f.color);
    g.fillStyle = DARK;
    g.font = '800 14px "Nunito Variable", sans-serif';
    g.textAlign = "center";
    g.fillText(f.label, x, gy - 137);
  }
  for (const f of s.figures) pin(g, gy, f);
}
