import type { Input, Snapshot, TagEvent } from "../../shared/tag";
import { sound } from "../sound";
import { TagPainter } from "./tagDraw";
import { TagPredictor } from "./tagPredictor";

/** Tummen behöver bara dras så här långt för full fart, och spaken följer med längre bort. */
const FULL = 26;
const LEASH = 48;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
};
/** Riktningen skickas högst så här tätt, och minst så här ofta även om den är oförändrad. */
const SEND_MS = 50;
const REPEAT_MS = 200;

export interface TagOptions {
  /** Min figur, eller -1 för den som tittar på. */
  me: number;
  colors: string[];
  onInput: (n: number, x: number, y: number) => void;
  onEvent: (e: TagEvent) => void;
  /** Varje bildruta: läget från servern, och tiden kvar för datten. */
  onFrame: (snap: Snapshot, fuse: number, stale: boolean) => void;
}

export class TagEngine {
  private readonly painter: TagPainter;
  private readonly predictor: TagPredictor;
  private readonly off = new AbortController();
  private readonly observer: ResizeObserver;
  private snap: Snapshot | null = null;
  private snapAt = 0;
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private readonly keys = new Set<string>();
  private steps: number[];
  private frame = 0;
  private last = performance.now();
  private sent = { x: 0, y: 0, at: 0 };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Elementen som ligger ovanpå rummet, så att det får plats emellan. */
    private readonly hud: HTMLElement,
    private readonly o: TagOptions,
  ) {
    this.painter = new TagPainter(canvas);
    this.predictor = new TagPredictor(o.me);
    this.steps = o.colors.map(() => 0);
    this.observer = new ResizeObserver(() => this.painter.resize(this.hud.offsetHeight + 8, 84));
    this.observer.observe(canvas);
    this.observer.observe(hud);
    this.listen();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.off.abort();
  }

  receive(snap: Snapshot): void {
    this.predictor.receive(snap);
    this.snap = snap;
    this.snapAt = performance.now();
    for (const e of snap.ev) this.event(e);
  }

  private event(e: TagEvent): void {
    const { painter: paint, o } = this;
    const at = (i: number) => this.predictor.shown(i);
    const mine = "id" in e && e.id === o.me;
    if (e.k === "it") {
      // Gnistorna visar var de faktiskt möttes, även om nätet är långsamt.
      paint.burst(e.x === undefined ? at(e.id) : { x: e.x, y: e.y!, z: e.z! }, "#e978c8", 18);
      sound.tagged(mine);
      if (mine) paint.rumble(0.25);
    }
    if (e.k === "boom") {
      paint.burst(e, "#eeaa6c", 34, 7);
      paint.burst(e, o.colors[e.id], 24, 5);
      paint.rumble(0.6);
      sound.boom();
    }
    if (e.k === "box") {
      paint.burst(at(e.id), "#b9e07a", 10, 3);
      sound.tagBox();
    }
    if (e.k === "swap") for (const i of [e.a, e.b]) paint.burst(at(i), "#8b7bff", 12, 3);
    if (e.k === "portal") {
      paint.burst({ ...e, z: 0 }, "#6fd6e4", 10, 3);
      paint.burst(at(e.id), "#6fd6e4", 10, 3);
    }
    if (e.k === "jump") sound.jump();
    if (e.k === "slip") sound.slip();
    if (e.k === "event") sound.roomEvent();
    o.onEvent(e);
  }

  private listen(): void {
    const { signal } = this.off;
    const place = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const surface = this.canvas.parentElement!;
    surface.addEventListener(
      "pointerdown",
      (e) => {
        if (this.stick || this.o.me < 0) return;
        e.preventDefault();
        this.stick = { id: e.pointerId, ...place(e), dx: 0, dy: 0 };
      },
      { signal },
    );
    addEventListener(
      "pointermove",
      (e) => {
        const s = this.stick;
        if (!s || s.id !== e.pointerId) return;
        const p = place(e);
        s.dx = p.x - s.x;
        s.dy = p.y - s.y;
        const far = Math.hypot(s.dx, s.dy) / LEASH;
        if (far > 1) {
          s.dx /= far;
          s.dy /= far;
          s.x = p.x - s.dx;
          s.y = p.y - s.dy;
        }
      },
      { signal },
    );
    const release = (e: PointerEvent) => {
      if (this.stick?.id === e.pointerId) this.stick = null;
    };
    addEventListener("pointerup", release, { signal });
    addEventListener("pointercancel", release, { signal });
    addEventListener(
      "blur",
      () => {
        this.stick = null;
        this.keys.clear();
      },
      { signal },
    );
    addEventListener(
      "keydown",
      (e) => {
        if (!KEYS[e.code]) return;
        e.preventDefault();
        this.keys.add(e.code);
      },
      { signal },
    );
    addEventListener("keyup", (e) => this.keys.delete(e.code), { signal });
    surface.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  }

  private input(): Input {
    let x = 0;
    let y = 0;
    for (const k of this.keys) {
      x += KEYS[k][0];
      y += KEYS[k][1];
    }
    if (this.stick) {
      const { dx, dy } = this.stick;
      const d = Math.hypot(dx, dy);
      if (d > 7) {
        x = (dx / d) * Math.min(1, d / FULL);
        y = (dy / d) * Math.min(1, d / FULL);
      }
    }
    return { x: Math.round(x * 50) / 50, y: Math.round(y * 50) / 50 };
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.max(0, Math.min(0.25, (now - this.last) / 1000));
    this.last = now;
    const snap = this.snap;
    const room = this.predictor.room;
    if (!snap || !room) return;
    const input = this.input();
    if (this.o.me >= 0 && !room.p[this.o.me].out) this.send(input, now);
    const stale = now - this.snapAt > 1500;
    // Tystnar servern står rummet still i stället för att figurerna springer i väg.
    if (now - this.snapAt < 400) this.predictor.advance(dt, input);
    const fuse = room.phase === "play" ? Math.max(0, snap.fuse - Math.min(0.4, (now - this.snapAt) / 1000)) : snap.fuse;
    room.p.forEach((p, i) => (this.steps[i] += Math.hypot(p.vx, p.vy) * dt));
    this.painter.draw(
      { room, at: room.p.map((_, i) => this.predictor.shown(i)), colors: this.o.colors, me: this.o.me, fuse, boxes: snap.boxes, peels: snap.peels, steps: this.steps },
      now,
      dt,
    );
    if (this.o.me >= 0 && !room.p[this.o.me].out) {
      if (this.stick) this.painter.stick(this.stick.x, this.stick.y, this.stick.dx, this.stick.dy);
      else if (room.phase === "ready") this.painter.stick(this.painter.restingStick.x, this.painter.restingStick.y, 0, 0);
    }
    this.o.onFrame(snap, fuse, stale);
  };

  private send(input: Input, now: number): void {
    const { sent } = this;
    const changed = input.x !== sent.x || input.y !== sent.y;
    if (now - sent.at < (changed ? SEND_MS : REPEAT_MS)) return;
    this.sent = { ...input, at: now };
    this.o.onInput(this.predictor.n, input.x, input.y);
  }
}
