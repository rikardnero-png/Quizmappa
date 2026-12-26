import {
  distanceAt,
  DT,
  jumpHeight,
  makeTrack,
  metres,
  newRunner,
  PX_PER_M,
  RUN_MAX_SECONDS,
  speed,
  step,
  type Hurdle,
} from "../../shared/hurdle";
import { sound } from "../sound";
import type { JumpMessage } from "../useGame";
import { drawScene, PLAYER_X, VIEW_W, type Figure } from "./hurdleDraw";

const ticks = (seconds: number) => Math.round(seconds / DT);
/** Avståndet mellan figurerna. De andra visas strax bakom, vilket också döljer nätets fördröjning. */
const SPREAD = 30;

export interface EngineOptions {
  seed: number;
  easy: boolean;
  /** När löpningen börjar, på den här mobilens klocka. */
  startAt: number;
  /** Laget jag springer för, eller null om jag bara tittar. */
  me: string | null;
  teams: { id: string; color: string }[];
  onOut(m: number, why: string | null, last: boolean): void;
  onMetres(m: number): void;
  onJump(at: number, cut: number | null): void;
}

/** Kör löpningen på en mobil: styrning och bild. Håller sig utanför React för jämn fart. */
export class HurdleEngine {
  private run = newRunner();
  private track: Hurdle[];
  private jumps: Record<string, { at: number; cut: number | null }[]> = {};
  private out: Record<string, number> = {};
  private down = false;
  private held = false;
  private cutSent = true;
  private slip = 0;
  private shown = 0;
  private over = false;
  private overAt = 0;
  private frame = 0;
  private readonly g: CanvasRenderingContext2D;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private canvas: HTMLCanvasElement,
    private o: EngineOptions,
  ) {
    this.g = canvas.getContext("2d")!;
    this.track = makeTrack(o.seed, o.easy);
    this.over = !o.me;
    addEventListener("pointerdown", this.press);
    addEventListener("pointerup", this.release);
    addEventListener("pointercancel", this.release);
    addEventListener("blur", this.release);
    addEventListener("keydown", this.key);
    addEventListener("keyup", this.keyUp);
    this.frame = requestAnimationFrame(this.loop);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    removeEventListener("pointerdown", this.press);
    removeEventListener("pointerup", this.release);
    removeEventListener("pointercancel", this.release);
    removeEventListener("blur", this.release);
    removeEventListener("keydown", this.key);
    removeEventListener("keyup", this.keyUp);
  }

  /** Senaste läget från servern. */
  sync(out: Record<string, number>): void {
    this.out = out;
    // Ensam kvar: löpningen är avgjord och slutar direkt.
    if (!this.over && this.o.teams.every((t) => t.id === this.o.me || t.id in out)) this.finish(null, true);
  }

  otherJump(m: JumpMessage): void {
    const list = (this.jumps[m.teamId] ??= []);
    const old = list.find((j) => j.at === m.at);
    if (old) old.cut = m.cut;
    else list.push({ at: m.at, cut: m.cut });
    if (list.length > 6) list.shift();
  }

  private get playing() {
    return !this.over && Date.now() >= this.o.startAt;
  }
  private press = (e: PointerEvent) => {
    if (!this.playing || (e.target as Element | null)?.closest?.("button, .modal-backdrop")) return;
    this.down = this.held = true;
  };
  private release = () => {
    this.held = false;
  };
  private key = (e: KeyboardEvent) => {
    if (e.code !== "Space" && e.code !== "ArrowUp") return;
    e.preventDefault();
    if (!e.repeat && this.playing) this.down = this.held = true;
  };
  private keyUp = (e: KeyboardEvent) => {
    if (e.code === "Space" || e.code === "ArrowUp") this.release();
  };

  private tick(): void {
    const s = this.run;
    step(s, this.track, this.down, this.held, this.o.easy);
    this.down = false;
    if (s.jumpedAt === s.t) {
      sound.jump();
      this.cutSent = s.cut;
      this.o.onJump(s.t, s.cut ? s.t : null);
    } else if (!this.cutSent && s.cut) {
      this.cutSent = true;
      this.o.onJump(s.jumpedAt, s.t);
    }
  }

  private finish(why: string | null, last = false): void {
    this.over = true;
    this.overAt = Date.now();
    if (why) sound.crash();
    this.o.onOut(metres(this.run.x), why, last);
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    const elapsed = (Date.now() - this.o.startAt) / 1000;
    if (!this.over && elapsed > 0) {
      let behind = Math.floor(elapsed / DT) - this.slip - this.run.t;
      // Hackar mobilen till hoppar banan inte fram, man fortsätter där man var.
      if (behind > 12) {
        this.slip += behind - 12;
        behind = 12;
      }
      while (behind-- > 0 && !this.over) {
        this.tick();
        if (this.run.dead) this.finish(this.run.why);
        else if (this.run.t >= ticks(RUN_MAX_SECONDS) || elapsed > RUN_MAX_SECONDS + 1.5) this.finish(null);
      }
      const m = metres(this.run.x);
      if (m !== this.shown) this.o.onMetres((this.shown = m));
    }
    this.draw(elapsed);
  };

  private draw(elapsed: number): void {
    const { canvas, g, run } = this;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = w / VIEW_W;
    g.setTransform(scale, 0, 0, scale, 0, 0);

    const { me, teams, easy } = this.o;
    // Den som åkt ut ligger kvar en stund och följer sedan de andra.
    const watching = this.over && (!me || Date.now() - this.overAt > 1300);
    const clock = Math.max(0, elapsed - 0.3);
    const x = watching ? distanceAt(clock, easy) : run.x;
    const tick = watching ? Math.floor(clock / DT) : run.t;
    const others = teams.filter((t) => watching || t.id !== me).filter((t) => !(t.id in this.out) && !(watching && t.id === me));
    const figures: Figure[] = others.map((t, i) => {
      const back = SPREAD * (watching ? i : i + 1);
      const at = tick - Math.round(back / speed(x, easy) / DT);
      const jump = this.jumps[t.id]?.filter((j) => j.at <= at).at(-1);
      return { x: PLAYER_X - back, y: jump ? jumpHeight(jump.at, jump.cut, at) : 0, color: t.color, tick: at, alpha: watching ? 1 : 0.6 };
    });
    figures.reverse();
    if (!watching) {
      const landed = (run.t - run.landedAt) * DT;
      figures.push({
        x: PLAYER_X,
        y: run.y,
        color: teams.find((t) => t.id === me)?.color ?? "#e978c8",
        tick: run.t,
        alpha: 1,
        squash: run.ground && run.landedAt && landed < 0.14 ? 1 - landed / 0.14 : 0,
        dead: run.dead && run.why !== "hal",
      });
    }
    drawScene(g, {
      height: h / scale,
      now: Date.now(),
      cam: x - PLAYER_X,
      track: this.track,
      flags: teams
        .filter((t) => t.id in this.out && (watching || t.id !== me))
        .map((t) => ({ x: this.out[t.id] * PX_PER_M, color: t.color, label: `${this.out[t.id]} m` })),
      figures,
      calm: this.calm,
    });
  }
}
