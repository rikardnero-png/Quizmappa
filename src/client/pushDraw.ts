import { DIRS, isOpen, type Dir, type PushRoom } from "../shared/push";

/** Ritar Knuffrummen på canvas. Färgerna följer Kvällsneon (se :root i styles.css). */
const COLORS = { magenta: "#e978c8", cyan: "#6fd6e4", orange: "#eeaa6c", violet: "#8a7cff", ink: "#f5f3ff", dark: "#0d0f1f" };
const BAGS = [COLORS.magenta, COLORS.orange, COLORS.violet];

export interface Frame {
  room: PushRoom;
  /** Läget före det pågående steget, och hur långt steget kommit (0–1). */
  from?: { pin: number; boxes: number[] };
  progress: number;
  /** Sidledes skak när det tar stopp, i pixlar. */
  shake: number;
  color: string;
  now: number;
  /** Mindre rörelse i systemets inställningar. */
  calm: boolean;
}

export interface Layout {
  x: number;
  y: number;
  /** Rutans sida i pixlar. */
  s: number;
}

export function layout(width: number, height: number, room: PushRoom): Layout {
  const s = Math.floor(Math.min((width - 8) / room.w, (height - 8) / room.h, 76));
  return { x: (width - s * room.w) / 2, y: (height - s * room.h) / 2, s };
}

type G = CanvasRenderingContext2D;

function box(g: G, x: number, y: number, w: number, h: number, r: number | number[], fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

function dot(g: G, x: number, y: number, rx: number, ry: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.fill();
}

/** Kartnålen. x och y är foten. */
function drawPin(g: G, x: number, y: number, s: number, color: string, dir: Dir, progress: number, f: Frame) {
  const [dx, dy] = DIRS[dir];
  g.save();
  g.translate(x, y);
  g.scale(s / 46, s / 46);
  dot(g, 0, 0, 13, 5, "#0006");
  if (!f.calm) g.translate(0, progress ? -Math.sin(progress * Math.PI) * 5 : -1.2 - Math.sin(f.now / 420) * 1.2);
  if (progress) g.rotate(dx * 0.1);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -1);
  g.bezierCurveTo(-5, -10, -15, -15, -15, -26);
  g.arc(0, -26, 15, Math.PI, 0);
  g.bezierCurveTo(15, -15, 5, -10, 0, -1);
  g.fill();
  g.strokeStyle = COLORS.dark;
  g.lineWidth = 1.5;
  g.stroke();
  dot(g, -8, -34, 3, 4, "#ffffff66");
  if (dir !== "u") {
    for (const eye of [-5, 5]) {
      const ex = eye + dx * 4;
      dot(g, ex, -26, 4, 5.2, "#fff");
      dot(g, ex + dx * 1.5, -25.5 + dy * 1.2, 2.2, 2.2, COLORS.dark);
    }
  }
  g.restore();
}

function drawBag(g: G, x: number, y: number, s: number, color: string, placed: boolean) {
  const m = s * 0.09;
  const w = s - m * 2;
  const h = s * 0.66;
  const top = y + s * 0.2;
  dot(g, x + s / 2, y + s * 0.9, w / 2, s * 0.09, "#0006");
  g.strokeStyle = COLORS.ink;
  g.lineWidth = s * 0.07;
  g.beginPath();
  g.roundRect(x + s * 0.36, y + s * 0.08, s * 0.28, s * 0.2, s * 0.06);
  g.stroke();
  box(g, x + m, top + s * 0.05, w, h, s * 0.13, COLORS.dark);
  box(g, x + m, top, w, h, s * 0.13, color);
  g.fillStyle = "#14122a40";
  g.fillRect(x + s * 0.25, top, s * 0.08, h);
  g.fillRect(x + s * 0.67, top, s * 0.08, h);
  g.fillStyle = "#ffffff4d";
  g.fillRect(x + s * 0.2, top + s * 0.04, s * 0.6, s * 0.05);
  if (!placed) return;
  dot(g, x + s / 2, top + h * 0.52, s * 0.17, s * 0.17, COLORS.ink);
  g.strokeStyle = COLORS.dark;
  g.lineWidth = s * 0.06;
  g.lineCap = g.lineJoin = "round";
  g.beginPath();
  g.moveTo(x + s * 0.42, top + h * 0.53);
  g.lineTo(x + s * 0.48, top + h * 0.62);
  g.lineTo(x + s * 0.59, top + h * 0.42);
  g.stroke();
  g.strokeStyle = COLORS.cyan;
  g.lineWidth = s * 0.05;
  g.beginPath();
  g.roundRect(x + m, top, w, h, s * 0.13);
  g.stroke();
}

function drawDoor(g: G, x: number, y: number, s: number, open: boolean, f: Frame) {
  if (open) {
    const a = f.calm ? 0.5 : 0.4 + 0.25 * Math.sin(f.now / 200);
    const glow = g.createRadialGradient(x + s / 2, y + s / 2, s * 0.2, x + s / 2, y + s / 2, s * 1.3);
    glow.addColorStop(0, `rgba(111,214,228,${a})`);
    glow.addColorStop(1, "rgba(111,214,228,0)");
    g.fillStyle = glow;
    g.fillRect(x - s, y - s, s * 3, s * 3);
  }
  box(g, x + s * 0.08, y + s * 0.05, s * 0.84, s * 0.95, [s * 0.3, s * 0.3, 0, 0], open ? COLORS.cyan : COLORS.orange);
  box(g, x + s * 0.17, y + s * 0.14, s * 0.66, s * 0.86, [s * 0.24, s * 0.24, 0, 0], open ? "#d8f8fd" : "#6b4a3a");
  if (open) {
    g.textAlign = "center";
    g.fillStyle = COLORS.dark;
    g.font = `400 ${s * 0.36}px Bungee, sans-serif`;
    g.fillText("UT", x + s / 2, y + s * 0.72);
    return;
  }
  g.strokeStyle = COLORS.orange;
  g.lineWidth = s * 0.07;
  g.beginPath();
  g.arc(x + s / 2, y + s * 0.47, s * 0.11, Math.PI, 0);
  g.stroke();
  box(g, x + s * 0.33, y + s * 0.47, s * 0.34, s * 0.28, s * 0.06, COLORS.orange);
  dot(g, x + s / 2, y + s * 0.6, s * 0.045, s * 0.045, COLORS.dark);
}

export function drawRoom(g: G, width: number, height: number, f: Frame): void {
  const r = f.room;
  const { x: x0, y: y0, s } = layout(width, height, r);
  g.clearRect(0, 0, width, height);
  if (s < 8) return;
  const X = (c: number) => x0 + (c % r.w) * s;
  const Y = (c: number) => y0 + Math.floor(c / r.w) * s;
  const odd = (c: number) => ((c % r.w) + Math.floor(c / r.w)) % 2 === 1;
  const floor = (c: number) => c >= 0 && c < r.wall.length && !r.wall[c];

  // Väggar och golv
  box(g, x0, y0, s * r.w, s * r.h, s * 0.3, "#3b3170");
  r.wall.forEach((wall, c) => {
    const x = X(c);
    const y = Y(c);
    if (!wall) {
      g.fillStyle = odd(c) ? "#171a35" : "#1c1f3f";
      g.fillRect(x, y, s, s);
      return;
    }
    if (odd(c)) {
      g.fillStyle = "#51458f";
      g.fillRect(x + s * 0.2, y + s * 0.3, s * 0.6, s * 0.09);
    }
    if (floor(c + r.w)) {
      g.fillStyle = "#251d49";
      g.fillRect(x, y + s * 0.68, s, s * 0.32);
    }
  });
  g.strokeStyle = "#e978c8b0";
  g.lineWidth = 2.5;
  g.lineCap = "round";
  g.beginPath();
  r.wall.forEach((wall, c) => {
    if (wall) return;
    const x = X(c);
    const y = Y(c);
    const line = (ax: number, ay: number, bx: number, by: number) => (g.moveTo(ax, ay), g.lineTo(bx, by));
    if (!floor(c - r.w)) line(x, y, x + s, y);
    if (!floor(c + r.w)) line(x, y + s, x + s, y + s);
    if (!floor(c - 1)) line(x, y, x, y + s);
    if (!floor(c + 1)) line(x + s, y, x + s, y + s);
  });
  g.stroke();

  // Plattor och dörr
  const pulse = f.calm ? 0.25 : 0.2 + 0.12 * Math.sin(f.now / 300);
  for (const c of r.goals) {
    box(g, X(c) + s * 0.1, Y(c) + s * 0.1, s * 0.8, s * 0.8, s * 0.16, `rgba(111,214,228,${pulse})`);
    g.strokeStyle = COLORS.cyan;
    g.lineWidth = 2.5;
    g.stroke();
    g.beginPath();
    g.arc(X(c) + s / 2, Y(c) + s / 2, s * 0.12, 0, 7);
    g.stroke();
  }
  drawDoor(g, X(r.door), Y(r.door), s, isOpen(r), f);

  // Väskor och nål, bakifrån och fram
  const between = (a: number, b: number) => ({
    x: X(a) + (X(b) - X(a)) * f.progress,
    y: Y(a) + (Y(b) - Y(a)) * f.progress,
  });
  const items = r.boxes.map((b, i) => {
    const p = between(f.from?.boxes[i] ?? b, b);
    return { y: p.y, draw: () => drawBag(g, p.x, p.y, s, BAGS[i % BAGS.length], r.goals.includes(b) && f.progress > 0.6) };
  });
  if (!r.out || f.from) {
    const p = between(f.from?.pin ?? r.pin, r.pin);
    const [dx, dy] = DIRS[r.dir];
    items.push({
      y: p.y + 0.1,
      draw: () => drawPin(g, p.x + s / 2 + f.shake * Math.abs(dx), p.y + s * 0.88 + f.shake * Math.abs(dy), s, f.color, r.dir, f.from ? f.progress : 0, f),
    });
  }
  for (const item of items.sort((a, b) => a.y - b.y)) item.draw();
}
