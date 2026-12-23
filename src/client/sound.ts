import { useEffect, useRef, useState } from "react";
import type { View } from "../shared/types";

/**
 * Små ljud och vibrationer: tickande när tiden håller på att ta slut och en
 * signal när det blir ens tur. Ljuden skapas med Web Audio, så inga ljudfiler behövs.
 */

const MUTE_KEY = "quizmappa-tyst";
let audio: AudioContext | null = null;
let muted = localStorage.getItem(MUTE_KEY) === "1";
const listeners = new Set<(m: boolean) => void>();

/** Mobiler kräver en tryckning innan ljud får spelas: lås upp vid första tryck. */
function unlock() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    // Inget ljud i den här webbläsaren.
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
}

function tone(freq: number, start: number, dur: number, vol = 0.18, type: OscillatorType = "sine") {
  if (!audio || audio.state !== "running") return;
  const t0 = audio.currentTime + start;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Stöds inte (t.ex. iPhone).
  }
}

export const sound = {
  /** Kort tick de sista sekunderna. */
  tick(last: boolean) {
    if (muted) return;
    tone(last ? 990 : 660, 0, last ? 0.18 : 0.08, last ? 0.2 : 0.12, "square");
    vibrate(last ? 120 : 30);
  },
  /** Tiden är slut. */
  timeUp() {
    if (muted) return;
    tone(330, 0, 0.35, 0.2, "sawtooth");
    tone(220, 0.2, 0.45, 0.2, "sawtooth");
    vibrate([200, 80, 200]);
  },
  /** Rätt svar. */
  right() {
    if (muted) return;
    tone(784, 0, 0.12);
    tone(1175, 0.1, 0.28);
    vibrate(60);
  },
  /** Fel svar. */
  wrong() {
    if (muted) return;
    tone(247, 0, 0.18, 0.18, "triangle");
    tone(185, 0.16, 0.35, 0.18, "triangle");
    vibrate([120, 60, 120]);
  },
  /** Hinderbanan: hopp, låda, skickat sabotage, träffad av sabotage och utslagen. */
  jump() {
    if (!muted) tone(440, 0, 0.09, 0.07, "triangle");
  },
  crate() {
    if (muted) return;
    tone(880, 0, 0.08, 0.12, "triangle");
    tone(1320, 0.07, 0.14, 0.12, "triangle");
  },
  send() {
    if (muted) return;
    tone(620, 0, 0.08, 0.1, "square");
    tone(310, 0.07, 0.12, 0.1, "square");
  },
  sabotaged() {
    if (muted) return;
    tone(190, 0, 0.3, 0.14, "sawtooth");
    vibrate([60, 40, 60]);
  },
  crash() {
    if (muted) return;
    tone(150, 0, 0.35, 0.18, "sawtooth");
    vibrate(150);
  },
  /** Datten: jag får datten, någon annan får den, och när tiden är slut för den som har den. */
  tagged(me: boolean) {
    if (muted) return;
    tone(me ? 196 : 523, 0, 0.12, 0.15, "square");
    tone(me ? 131 : 784, 0.1, 0.2, 0.15, "square");
    if (me) vibrate(140);
  },
  boom() {
    if (muted) return;
    tone(110, 0, 0.6, 0.25, "sawtooth");
    tone(65, 0.05, 0.8, 0.25, "square");
    vibrate([80, 40, 160]);
  },
  slip() {
    if (!muted) tone(700, 0, 0.25, 0.08, "sine");
  },
  /** Knuffrummen: en väska knuffas, eventuellt in på en platta. */
  push(placed: boolean) {
    if (muted) return;
    tone(placed ? 620 : 160, 0, placed ? 0.14 : 0.08, 0.14, "triangle");
  },
  /** Knuffrummen: det tog stopp. */
  bump() {
    if (muted) return;
    tone(105, 0, 0.08, 0.12, "square");
  },
  /** Er tur! */
  yourTurn() {
    if (muted) return;
    tone(660, 0, 0.15);
    tone(880, 0.12, 0.15);
    tone(1320, 0.24, 0.3);
    vibrate([80, 60, 80]);
  },
};

export function useMuted(): [boolean, () => void] {
  const [m, setM] = useState(muted);
  useEffect(() => {
    listeners.add(setM);
    return () => void listeners.delete(setM);
  }, []);
  const toggle = () => {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    listeners.forEach((l) => l(muted));
    if (!muted) {
      unlock();
      setTimeout(() => sound.yourTurn(), 50);
    }
  };
  return [m, toggle];
}

/** Tickar de sista fem sekunderna och signalerar när tiden tar slut. */
export function useTimerSounds(left: number | null, deadline: number | null) {
  const last = useRef<{ deadline: number | null; sec: number | null }>({ deadline: null, sec: null });
  useEffect(() => {
    if (left === null || deadline === null) return;
    const sec = Math.ceil(left);
    const prev = last.current;
    if (prev.deadline !== deadline) {
      last.current = { deadline, sec };
      return;
    }
    if (sec === prev.sec) return;
    last.current = { deadline, sec };
    if (sec >= 1 && sec <= 5) sound.tick(sec === 1);
    else if (sec === 0 && prev.sec === 1) sound.timeUp();
  }, [left, deadline]);
}

/**
 * Nyckel som ändras varje gång det blir mitt lags (eller min) tur att göra något,
 * null när det inte är vår tur.
 */
export function turnKey(view: View): string | null {
  const me = view.me;
  const team = me?.teamId;
  if (!me || !team) return null;
  if (view.phase === "choose") return view.chooserTeamId === team ? `choose-${view.roundNo}` : null;
  if (view.phase !== "round" || !view.round) return null;
  const r = view.round;
  const base = `${view.roundNo}-${r.kind}`;
  switch (r.kind) {
    case "topp10":
      return r.step !== "done" && r.turnTeamId === team ? `${base}-${r.feed.length}` : null;
    case "pingpong":
      return r.step === "answer" && r.turnTeamId === team ? `${base}-${r.said.length}` : null;
    case "tiokampen":
      // Egna svar räknas inte: är laget ensamt kvar är det fortfarande samma tur, och då hörs rätt-ljudet i stället.
      return r.step === "turn" && r.turn === team
        ? `${base}-${r.index}-${r.items.filter((i) => i.taken && i.taken.teamId !== team).length}`
        : null;
    case "skalan":
      return r.teamId === team && (r.step === "clue" || r.step === "guess") ? `${base}-${r.index}-${r.step}` : null;
    case "girig":
      return r.step === "lock" && !r.locked[team] && view.teams.find((t) => t.id === team)?.captainId === me.id ? `${base}-${r.index}` : null;
    case "hinderbana":
    case "datten":
      return r.step === "ready" && r.runners[team] === me.id && !r.ready.includes(team) ? `${base}-${r.heat}` : null;
    case "duellen":
      return r.step === "ready" && r.duelists[team] === me.id && !r.ready.includes(team) ? `${base}-${r.duel}` : null;
    case "budkrig":
      return r.step === "deliver" && r.high?.teamId === team ? `${base}-${r.index}` : null;
    default:
      return null;
  }
}

/** Spelar en signal när det blir ens tur. */
export function useTurnSound(view: View | null) {
  const key = view ? turnKey(view) : null;
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (key && key !== prev.current) sound.yourTurn();
    prev.current = key;
  }, [key]);
}
