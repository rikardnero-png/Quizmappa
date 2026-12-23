import { COLS, heightAt, LONG_REACH, RAMP, REACH, ROWS, tileAt, type Room, type Spot } from "../../shared/tag";

/** Ritar rummet i Datten snett uppifrån. */

export interface Scene {
  room: Room;
  /** Var varje figur ska ritas. */
  at: Spot[];
  colors: string[];
  me: number;
  fuse: number;
  boxes: Spot[];
  peels: Spot[];
  /** Hur långt varje figur har sprungit, för benen. */
  steps: number[];
}

interface Particle extends Spot {
  vx: number;
  vy: number;
  vz: number;
  color: string;
  life: number;
}

/** Hur mycket en nivå syns i höjdled, i rutor. */
const LIFT = 0.42;
const TOP = ["", "#3b3470", "#5c4386"];
const SIDE = ["", "#574c9c", "#8a559c"];
const EDGE = ["", "#8b7bff", "#e978c8"];
const STAIRS = ["#41809b", "#4f9cb4", "#5fb9cc", "#6fd6e4"];
const BOOKS = ["#e978c8", "#6fd6e4", "#b9e07a", "#eeaa6c", "#8b7bff"];

export class TagPainter {
  private g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  /** En ruta i pixlar, och rummets övre vänstra hörn. */
  private t = 0;
  private ox = 0;
  private oy = 0;
  private particles: Particle[] = [];
  private shake = 0;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
  }

  /** top och bottom är plats för det som ligger ovanpå bilden. */
  resize(top: number, bottom: number): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    const q = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = width * q;
    this.canvas.height = height * q;
    this.g.setTransform(q, 0, 0, q, 0, 0);
    this.w = width;
    this.h = height;
    this.t = Math.max(8, Math.min((width - 12) / COLS, (height - top - bottom) / (ROWS + 0.9)));
    this.ox = (width - this.t * COLS) / 2;
    this.oy = top + this.t * 0.9;
  }

  burst(at: Spot, color: string, count: number, speed = 4): void {
    for (let i = 0; i < (this.calm ? Math.min(count, 6) : count); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random());
      this.particles.push({ x: at.x, y: at.y, z: at.z + 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: Math.random() * 4, color, life: 0.5 + Math.random() * 0.5 });
    }
  }

  rumble(seconds: number): void {
    if (!this.calm) this.shake = seconds;
  }

  draw(s: Scene, now: number, dt: number): void {
    const { g, t } = this;
    g.fillStyle = "#0d0f1f";
    g.fillRect(0, 0, this.w, this.h);
    g.save();
    this.shake = Math.max(0, this.shake - dt);
    if (this.shake) g.translate((Math.random() - 0.5) * this.shake * 16, (Math.random() - 0.5) * this.shake * 16);
    this.wall(s.room.event?.k === "vind");

    // Bakifrån och fram, så att höga saker skymmer det som står bakom.
    const things: [number, () => void][] = [
      ...s.boxes.map((b): [number, () => void] => [b.y, () => this.crate(b, now)]),
      ...s.peels.map((b): [number, () => void] => [b.y, () => this.peel(b)]),
      ...s.at.flatMap((p, i): [number, () => void][] => (s.room.p[i].out ? [] : [[p.y + 0.01, () => this.pin(s, i, now)]])),
    ];
    things.sort((a, b) => a[0] - b[0]);
    let i = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) this.tile(s.room.map, c, r, now);
      while (i < things.length && (things[i][0] < r + 1 || r === ROWS - 1)) things[i++][1]();
    }

    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= 9 * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      g.fillStyle = p.color;
      g.fillRect(this.x(p.x) - t * 0.065, this.y(p.y, p.z) - t * 0.065, t * 0.13, t * 0.13);
      return p.life > 0;
    });
    g.globalAlpha = 1;
    this.weather(s, now);
    // Ringen ritas sist, så att datten syns även i mörkret.
    this.ring(s, now);
    g.restore();
  }

  /** Styrspaken under tummen. */
  stick(x: number, y: number, dx: number, dy: number): void {
    const { g } = this;
    g.globalAlpha = 0.6;
    g.strokeStyle = "#b9b8d8";
    g.lineWidth = 3;
    this.disc(x, y, 48);
    g.stroke();
    g.fillStyle = "#f4f3ff";
    this.disc(x + dx, y + dy, 20);
    g.fill();
    g.globalAlpha = 1;
  }

  get restingStick(): { x: number; y: number } {
    return { x: this.w / 2, y: this.h - 74 };
  }

  private x(x: number): number {
    return this.ox + x * this.t;
  }

  private y(y: number, z = 0): number {
    return this.oy + (y - z * LIFT) * this.t;
  }

  private disc(x: number, y: number, rx: number, ry = rx, angle = 0): void {
    this.g.beginPath();
    this.g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  }

  private rounded(x: number, y: number, w: number, h: number, r: number | number[], fill: string): void {
    this.g.fillStyle = fill;
    this.g.beginPath();
    this.g.roundRect(x, y, w, h, r);
    this.g.fill();
  }

  private line(...points: [number, number][]): void {
    this.g.beginPath();
    points.forEach(([x, y], i) => (i ? this.g.lineTo(x, y) : this.g.moveTo(x, y)));
    this.g.stroke();
  }

  /** En låda på golvet: ovansida och framsida. */
  private slab(x0: number, y0: number, x1: number, y1: number, h: number, top: string, side: string): void {
    const { g, t } = this;
    const left = this.x(x0);
    const width = (x1 - x0) * t + 0.6;
    g.fillStyle = top;
    g.fillRect(left, this.y(y0, h), width, (y1 - y0) * t + 0.6);
    if (h > 0) {
      g.fillStyle = side;
      g.fillRect(left, this.y(y1, h), width, h * LIFT * t);
    }
  }

  private tile(map: number, c: number, r: number, now: number): void {
    const { g, t } = this;
    const k = tileAt(map, c, r);
    const odd = (c + r) % 2 === 1;
    this.slab(c, r, c + 1, r + 1, 0, odd ? "#222447" : "#282a50", "");
    if (k === "1" || k === "2") {
      const h = Number(k);
      this.slab(c, r, c + 1, r + 1, h, odd ? TOP[h] : `${TOP[h]}f0`, SIDE[h]);
      const drop = (a: number, b: number) => {
        const n = tileAt(map, a, b);
        return n === "X" || (n !== "#" && !RAMP[n] && !(Number(n) >= h));
      };
      g.fillStyle = EDGE[h];
      if (drop(c, r + 1)) g.fillRect(this.x(c), this.y(r + 1, h) - 2, t + 0.6, 3);
      if (drop(c, r - 1)) g.fillRect(this.x(c), this.y(r, h), t + 0.6, 2);
      if (drop(c - 1, r)) g.fillRect(this.x(c), this.y(r, h), 2, t);
      if (drop(c + 1, r)) g.fillRect(this.x(c + 1) - 2, this.y(r, h), 2, t);
    }
    if (RAMP[k]) this.stairs(c, r, RAMP[k]);
    if (k === "#") this.furniture(c, r);
    if (k === "*") this.trampoline(this.x(c + 0.5), this.y(r + 0.5));
    if (k === "A" || k === "B")
      ["#f4f3ff", "#6fd6e4", "#8b7bff"].forEach((color, i) => {
        const a = (this.calm ? 0 : now / 300) * (i % 2 ? -1 : 1);
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(this.x(c + 0.5), this.y(r + 0.5), t * 0.14 * (i + 1), t * 0.11 * (i + 1), 0, a, a + 5);
        g.stroke();
      });
  }

  private stairs(c: number, r: number, [dx, dy, base]: [number, number, number]): void {
    if (base) this.slab(c, r, c + 1, r + 1, base, TOP[base], SIDE[base]);
    for (let i = 0; i < 4; i++) {
      const k = dx + dy < 0 ? 3 - i : i;
      const h = base + (k + 0.5) / 4;
      if (dy) this.slab(c + 0.06, r + i / 4, c + 0.94, r + (i + 1) / 4, h, STAIRS[k], "#264d63");
      else this.slab(c + i / 4, r + 0.06, c + (i + 1) / 4, r + 0.94, h, STAIRS[k], "#264d63");
    }
  }

  private trampoline(x: number, y: number): void {
    const { g, t } = this;
    g.fillStyle = "#0d0f1f";
    this.disc(x, y + 3, t * 0.42, t * 0.34);
    g.fill();
    g.fillStyle = "#eeaa6c";
    this.disc(x, y, t * 0.42, t * 0.33);
    g.fill();
    g.fillStyle = "#2a1d33";
    this.disc(x, y, t * 0.31, t * 0.23);
    g.fill();
    g.strokeStyle = "#eeaa6c";
    g.lineWidth = 2.5;
    g.lineCap = g.lineJoin = "round";
    for (const k of [-3, 3]) this.line([x - 6, y + k + 2], [x, y + k - 3], [x + 6, y + k + 2]);
  }

  private furniture(c: number, r: number): void {
    const { g, t } = this;
    const kind = (c * 7 + r * 5) % 3;
    if (kind === 0) {
      // Bokhylla
      const h = 1.05;
      this.slab(c + 0.04, r + 0.06, c + 0.96, r + 0.96, h, "#a5633f", "#6d3f2c");
      BOOKS.forEach((color, i) => {
        g.fillStyle = color;
        g.fillRect(this.x(c + 0.13 + i * 0.15), this.y(r + 0.96, h) + t * 0.1, t * 0.11, t * 0.29);
      });
      this.rounded(this.x(c + 0.2), this.y(r + 0.22, h), t * 0.55, t * 0.4, 3, "#f4f3ff");
      g.fillStyle = "#6fd6e4";
      g.fillRect(this.x(c + 0.27), this.y(r + 0.3, h), t * 0.18, t * 0.24);
      g.fillStyle = "#b9e07a";
      g.fillRect(this.x(c + 0.5), this.y(r + 0.34, h), t * 0.16, t * 0.14);
    } else if (kind === 1) {
      // Krukväxt
      this.slab(c + 0.18, r + 0.3, c + 0.82, r + 0.92, 0.6, "#d98457", "#a85c3a");
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        g.fillStyle = i % 2 ? "#7fb45a" : "#9ccc6c";
        this.disc(this.x(c + 0.5) + Math.cos(a) * t * 0.22, this.y(r + 0.5, 1) + Math.sin(a) * t * 0.18, t * 0.24, t * 0.12, a);
        g.fill();
      }
    } else {
      // Jordglob på ett bord
      this.slab(c + 0.04, r + 0.06, c + 0.96, r + 0.96, 0.75, "#4b6fa8", "#2f4774");
      const x = this.x(c + 0.5);
      const y = this.y(r + 0.45, 1.05);
      g.strokeStyle = "#f4f3ff";
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, t * 0.33, -0.9, 2.2);
      g.stroke();
      g.fillStyle = "#6fd6e4";
      this.disc(x, y, t * 0.27);
      g.fill();
      g.fillStyle = "#b9e07a";
      this.disc(x - t * 0.08, y - t * 0.06, t * 0.13, t * 0.09, 0.5);
      g.fill();
      this.disc(x + t * 0.1, y + t * 0.1, t * 0.08, t * 0.06);
      g.fill();
    }
  }

  private crate(b: Spot, now: number): void {
    const { g, t } = this;
    const s = t * 0.6;
    const x = this.x(b.x) - s / 2;
    const y = this.y(b.y, b.z) - s * 0.8 - (this.calm ? 0 : Math.sin(now / 260 + b.x) * 2);
    g.fillStyle = "#05060d77";
    this.disc(this.x(b.x), this.y(b.y, b.z) + 3, s * 0.5, s * 0.2);
    g.fill();
    this.rounded(x - 3, y - 3, s + 6, s + 6, 9, "#b9e07a55");
    this.rounded(x, y, s, s, 6, "#b9e07a");
    this.text("?", this.x(b.x), y + s * 0.76, `400 ${s * 0.7}px Bungee, sans-serif`, "#1b2a0c");
  }

  private peel(b: Spot): void {
    const { g } = this;
    const x = this.x(b.x);
    const y = this.y(b.y, b.z);
    g.strokeStyle = "#ffd23f";
    g.lineWidth = 5;
    g.lineCap = "round";
    for (const a of [0.3, 1.57, 2.84]) {
      g.beginPath();
      g.moveTo(x, y - 6);
      g.quadraticCurveTo(x + Math.cos(a) * 8, y - 6, x + Math.cos(a) * 11, y + Math.sin(a) * 5);
      g.stroke();
    }
    g.fillStyle = "#8a6a1a";
    this.disc(x, y - 8, 2.5);
    g.fill();
  }

  private text(s: string, x: number, y: number, font: string, fill: string): void {
    this.g.font = font;
    this.g.textAlign = "center";
    this.g.fillStyle = fill;
    this.g.fillText(s, x, y);
  }

  private pin(s: Scene, i: number, now: number): void {
    const { g, t } = this;
    const p = s.room.p[i];
    const at = s.at[i];
    const x = this.x(at.x);
    const y = this.y(at.y, at.z);
    const it = i === s.room.it;
    g.fillStyle = "#05060d88";
    this.disc(x, this.y(at.y, Math.min(at.z, heightAt(s.room.map, p.x, p.y))), t * 0.27, t * 0.13);
    g.fill();
    if (p.fast > 0 && !this.calm) {
      g.strokeStyle = "#b9e07a";
      g.lineWidth = 3;
      for (const k of [-0.12, 0, 0.12]) this.line([x - p.vx * t * 0.05, y - t * 0.3 - p.vy * t * 0.05 + k * t], [x - p.vx * t * 0.13, y - t * 0.3 - p.vy * t * 0.13 + k * t]);
    }

    g.save();
    g.globalAlpha = p.ghost > 0 ? 0.4 : 1;
    g.translate(x, y);
    const size = (t / 39) * 1.02;
    g.scale(p.vx < -0.2 ? -size : size, size);
    if (p.slip > 0) {
      g.translate(0, -18);
      g.rotate(p.slip * 14);
      g.translate(0, 18);
    }
    const running = Math.hypot(p.vx, p.vy) > 0.4 && p.freeze <= 0;
    const swing = running ? Math.sin(s.steps[i] * 9) : 0;
    g.strokeStyle = "#f4f3ff";
    g.lineWidth = 4;
    g.lineCap = "round";
    for (const k of [-1, 1]) this.line([k * 2, -11], [k * 4 + (p.air ? k * 4 : swing * k * 5), -1 - Math.max(0, swing * k) * 4]);
    if (running) g.rotate(0.1);
    g.fillStyle = s.colors[i];
    g.beginPath();
    g.moveTo(0, -6);
    g.bezierCurveTo(-4, -14, -13, -18, -13, -28);
    g.arc(0, -28, 13, Math.PI, 0);
    g.bezierCurveTo(13, -18, 4, -14, 0, -6);
    g.fill();
    g.fillStyle = "#ffffff55";
    this.disc(-6, -34, 3, 4, 0.6);
    g.fill();
    for (const e of [0, 8]) {
      g.fillStyle = "#fff";
      this.disc(e, -29, 3.8, 4.9);
      g.fill();
      g.fillStyle = "#14122a";
      this.disc(e + 1.3, -28.5, 2.1);
      g.fill();
    }
    g.restore();

    if (it) {
      this.rounded(x - t * 0.36, y - t * 1.62, t * 0.72, t * 0.5, t * 0.2, "#e978c8");
      this.text(String(Math.ceil(s.fuse)), x, y - t * 1.22, `800 ${t * 0.42}px "Baloo 2 Variable", sans-serif`, "#1c0a17");
    } else if (i === s.me) {
      // Pilen visar vem som är jag, och studsar inför start så att man hittar sig.
      const hop = s.room.phase === "ready" && !this.calm ? Math.abs(Math.sin(now / 220)) * 6 : 0;
      g.fillStyle = "#fff";
      g.beginPath();
      g.moveTo(x - 7, y - t * 1.3 - hop);
      g.lineTo(x + 7, y - t * 1.3 - hop);
      g.lineTo(x, y - t * 1.12 - hop);
      g.fill();
    }
  }

  private ring(s: Scene, now: number): void {
    const { it } = s.room;
    if (it < 0) return;
    const { g, t } = this;
    const x = this.x(s.at[it].x);
    const y = this.y(s.at[it].y, s.at[it].z);
    const r = REACH * (s.room.p[it].arm > 0 ? LONG_REACH : 1) * t;
    const pulse = this.calm ? 0.5 : (now / (s.fuse < 5 ? 260 : 520)) % 1;
    g.fillStyle = "#e978c82e";
    g.strokeStyle = "#e978c8";
    g.lineWidth = 3;
    this.disc(x, y, r, r * 0.8);
    g.fill();
    g.stroke();
    g.globalAlpha = 1 - pulse;
    this.disc(x, y, r * (1 + pulse * 0.5), r * 0.8 * (1 + pulse * 0.5));
    g.stroke();
    g.globalAlpha = 1;
  }

  private wall(open: boolean): void {
    const { g, t } = this;
    const left = this.x(0) - 5;
    const width = t * COLS + 10;
    const top = this.oy - t * 0.9;
    this.rounded(left, top, width, t * 0.95, [12, 12, 0, 0], "#2b2350");
    g.fillStyle = "#8b7bff";
    g.fillRect(left, this.oy - 4, width, 4);
    // Världskarta, logga och fönster
    this.rounded(this.x(0.6), top + t * 0.14, t * 1.7, t * 0.56, 4, "#6fd6e4");
    g.fillStyle = "#b9e07a";
    for (const [u, v, s] of [[0.95, 0.36, 0.2], [1.15, 0.5, 0.12], [1.6, 0.33, 0.24], [1.9, 0.52, 0.12]]) {
      this.disc(this.x(u), top + t * v, t * s, t * s * 0.6, 0.3);
      g.fill();
    }
    const font = `400 ${t * 0.42}px Bungee, sans-serif`;
    this.text("QUIZMAPPA", this.x(5) + 2, top + t * 0.59, font, "#397f94");
    this.text("QUIZMAPPA", this.x(5), top + t * 0.55, font, "#e978c8");
    this.rounded(this.x(8), top + t * 0.12, t * 1.4, t * 0.6, 4, open ? "#f4f3ff" : "#0d0f1f");
    g.strokeStyle = "#eeaa6c";
    g.lineWidth = 3;
    g.strokeRect(this.x(8), top + t * 0.12, t * 1.4, t * 0.6);
    this.line([this.x(8.7), top + t * 0.12], [this.x(8.7), top + t * 0.72]);
    g.fillStyle = "#2b2350";
    g.fillRect(left, this.oy, 5, t * ROWS);
    g.fillRect(left + width - 5, this.oy, 5, t * ROWS);
    this.rounded(left, this.oy + t * ROWS, width, 7, [0, 0, 8, 8], "#2b2350");
  }

  /** Halt golv, vind och mörker ligger som ett lager över hela rummet. */
  private weather(s: Scene, now: number): void {
    const e = s.room.event;
    if (!e) return;
    const { g, t } = this;
    if (e.k === "is") {
      g.fillStyle = "#bfefff2e";
      g.fillRect(this.x(0), this.oy, t * COLS, t * ROWS);
      g.strokeStyle = "#e8fbff66";
      g.lineWidth = 2;
      for (let k = 0; k < 14; k++) {
        const x = this.x(((k * 3.7) % 9) + 0.3);
        const y = this.y(((k * 5.3) % 13) + 0.6);
        this.line([x, y], [x + t * 0.4, y - t * 0.3]);
      }
    }
    if (e.k === "vind") {
      g.strokeStyle = "#f4f3ff77";
      g.lineWidth = 2.5;
      g.lineCap = "round";
      for (let k = 0; k < 16; k++) {
        const u = ((this.calm ? 0.5 : now / 600) + k * 0.37) % 1;
        const across = (k * 0.617) % 1;
        const x = (e.dx ? (e.dx > 0 ? u : 1 - u) : across) * COLS;
        const y = (e.dy ? (e.dy > 0 ? u : 1 - u) : across) * ROWS;
        this.line([this.x(x), this.y(y)], [this.x(x - e.dx * 0.8), this.y(y - e.dy * 0.8)]);
      }
    }
    if (e.k === "morkt") {
      const me = s.me >= 0 && !s.room.p[s.me].out ? s.at[s.me] : null;
      let fill: string | CanvasGradient = "#05060d99";
      if (me) {
        const x = this.x(me.x);
        const y = this.y(me.y, me.z) - t * 0.4;
        fill = g.createRadialGradient(x, y, t * 1.5, x, y, t * 3.2);
        fill.addColorStop(0, "#05060d00");
        fill.addColorStop(1, "#05060df7");
      }
      g.globalAlpha = Math.max(0, Math.min(1, (6 - e.left) * 3, e.left * 3));
      g.fillStyle = fill;
      g.fillRect(this.x(0) - 5, this.oy - t * 0.9, t * COLS + 10, t * (ROWS + 0.9) + 7);
      g.globalAlpha = 1;
    }
  }
}
