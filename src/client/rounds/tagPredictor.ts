import { DT, moveRunner, unpackRunner, type Input, type Room, type Runner, type Snapshot, type Spot } from "../../shared/tag";

const HISTORY = 128;
/**
 * Så många steg (0,15 s) räknar mobilen som mest fram i förväg. Är nätet långsammare än så visas
 * rörelsen hellre lite sent, annars ser man ut att ha kommit undan när servern redan låtit någon datta en.
 */
const MAX_AHEAD = 9;
/** Längre hopp än så är en portal eller ett platsbyte, och ska synas direkt. */
const JUMP = 1.3;

/**
 * Visar rummet i Datten utan att vänta på nätet. Mobilen kör samma regler som servern för alla
 * figurer. När ett läge kommer från servern räknas det fram till nu med de senaste riktningarna,
 * och skillnaden mot det som visades jämnas ut på några bildrutor.
 */
export class TagPredictor {
  room: Room | null = null;
  /** Antal egna steg hittills. */
  n = 0;
  private history: Input[] = [];
  private errors: Spot[] = [];
  private rest = 0;
  /** Så många steg efter tummen som den egna figuren visas, på ett långsamt nät. */
  private late = 0;

  constructor(private readonly me: number) {}

  receive(snap: Snapshot): void {
    const before = this.room?.p.map((_, i) => this.shown(i));
    const room: Room = { map: snap.map, it: snap.it, phase: snap.phase, event: snap.event, p: snap.p.map(unpackRunner) };
    this.room = room;
    const ack = this.me >= 0 ? snap.ack[this.me] : -1;
    const ahead = ack < 0 ? 0 : Math.max(0, this.n - ack);
    this.late = Math.min(HISTORY - 1, Math.max(0, ahead - MAX_AHEAD));
    for (let n = this.n - ahead + 1; n <= this.n - this.late; n++) this.step(this.inputAt(n));
    this.errors = room.p.map((p, i) => {
      const old = before?.[i];
      if (!old || Math.hypot(old.x - p.x, old.y - p.y) > JUMP) return { x: 0, y: 0, z: 0 };
      return { x: old.x - p.x, y: old.y - p.y, z: old.z - p.z };
    });
  }

  advance(seconds: number, input: Input): void {
    this.rest = Math.min(this.rest + seconds, 0.25);
    while (this.rest >= DT) {
      this.rest -= DT;
      this.n++;
      this.history[this.n % HISTORY] = input;
      this.step(this.inputAt(this.n - this.late));
    }
    const keep = Math.exp(-12 * seconds);
    for (const e of this.errors) {
      e.x *= keep;
      e.y *= keep;
      e.z *= keep;
    }
  }

  /** Var figuren ska ritas. */
  shown(i: number): Spot {
    const p = this.room!.p[i];
    const e = this.errors[i] ?? { x: 0, y: 0, z: 0 };
    return { x: p.x + e.x, y: p.y + e.y, z: p.z + e.z };
  }

  private inputAt(n: number): Input {
    return this.history[((n % HISTORY) + HISTORY) % HISTORY] ?? { x: 0, y: 0 };
  }

  private step(input: Input): void {
    const room = this.room;
    if (!room || (room.phase !== "play" && room.phase !== "boom")) return;
    room.p.forEach((p, i) => {
      if (!p.out) moveRunner(room, i, i === this.me ? input : heading(p));
    });
  }
}

/** De andra antas fortsätta åt samma håll. Riktningen är redan omvänd för den som är snurrig. */
function heading(p: Runner): Input {
  const s = p.dizzy > 0 ? -1 : 1;
  return { x: p.dx * s, y: p.dy * s };
}
