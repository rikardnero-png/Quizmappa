import PartySocket from "partysocket";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, ServerMessage, View } from "../shared/types";
import { noteBuild } from "./update";

const ID_KEY = "quizmappa-spelare";
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Tar över en annan spelares plats (t.ex. efter byte av telefon). */
export function adoptPlayerId(id: string) {
  localStorage.setItem(ID_KEY, id);
}

export function playerId(): string {
  let id = localStorage.getItem(ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(ID_KEY, id);
  }
  return id;
}

export function newCode(): string {
  return Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");
}

/** De andra löparnas hopp i Hinderbanan. Går förbi spelets tillstånd för att komma fram snabbt. */
export type JumpMessage = Extract<ServerMessage, { type: "hurdleJump" }>;
export const jumpListeners = new Set<(m: JumpMessage) => void>();

/** Rummet i Datten, 20 gånger i sekunden. Går förbi React för att inte rita om allt. */
export type TagSnapshot = Extract<ServerMessage, { type: "tag" }>["snap"];
export const tagListeners = new Set<(s: TagSnapshot) => void>();

export type Status = "connecting" | "open" | "notFound";

export interface GameConnection {
  view: View | null;
  status: Status;
  error: string | null;
  clockOffset: number;
  send: (a: Action) => void;
  clearError: () => void;
}

/** Håller anslutningen till spelrummet. Återansluter av sig själv om mobilen tappar nätet. */
export function useGame(code: string, name: string, create: boolean, onCodeTaken: () => void): GameConnection {
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const socketRef = useRef<PartySocket | null>(null);
  const joined = useRef(false);

  useEffect(() => {
    joined.current = false;
    setView(null);
    setStatus("connecting");
    const socket = new PartySocket({ host: location.host, party: "game", room: code, id: playerId() });
    socketRef.current = socket;

    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "join", name, create: create && !joined.current } satisfies Action));
    });
    socket.addEventListener("close", () => setStatus((s) => (s === "notFound" ? s : "connecting")));
    socket.addEventListener("message", (e: MessageEvent) => {
      const msg = JSON.parse(e.data as string) as ServerMessage;
      if (msg.type === "state") {
        if (noteBuild(msg.build, msg.view.phase)) return;
        joined.current = true;
        setStatus("open");
        setView(msg.view);
        setClockOffset(msg.view.serverNow - Date.now());
      } else if (msg.type === "hurdleJump") {
        jumpListeners.forEach((l) => l(msg));
      } else if (msg.type === "tag") {
        tagListeners.forEach((l) => l(msg.snap));
      } else if (msg.type === "notFound") {
        if (!create || joined.current) {
          setStatus("notFound");
          socket.close();
        }
      } else if (msg.type === "error") {
        if (msg.message === "CODE_TAKEN") onCodeTaken();
        else setError(msg.message);
      }
    });
    // Mobilen kan ha sovit med en död anslutning: anslut direkt när sidan syns igen.
    const wake = () => {
      if (document.visibilityState === "visible" && socket.readyState !== WebSocket.OPEN) socket.reconnect();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      socket.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const send = useCallback((a: Action) => {
    setError(null);
    socketRef.current?.send(JSON.stringify(a));
  }, []);

  // Felmeddelanden försvinner av sig själva efter en stund.
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(t);
  }, [error]);
  return { view, status, error, clockOffset, send, clearError: () => setError(null) };
}

/** Sekunder kvar till en tidsgräns, uppdateras flera gånger i sekunden. */
export function useCountdown(deadline: number | null, clockOffset: number): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [deadline]);
  if (deadline === null) return null;
  return Math.max(0, (deadline - (now + clockOffset)) / 1000);
}
