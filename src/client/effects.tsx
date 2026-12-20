import { useEffect, useRef, useState } from "react";
import type { CategoryId } from "../shared/types";
import { CATEGORY_INFO } from "../shared/types";

/** En symbol per kategori, används i kategorivalet och i introt. */
export const CATEGORY_ICON: Record<CategoryId, string> = {
  resan: "🚂",
  topp10: "🔟",
  tidslinjen: "⏳",
  procenten: "🧮",
  hjarnslappet: "🧠",
  litar: "🤝",
  duellen: "⚔️",
  pingpong: "🏓",
  narmast: "🌍",
  musik: "🎵",
  flocken: "🐑",
  tiokampen: "🎯",
  sport: "⚽",
  budkrig: "💰",
  skalan: "🎚️",
  girig: "🤑",
};

/** Kort intro när en ny omgång börjar: stor symbol och kategorinamn. */
export function RoundIntro({ category, roundKey }: { category: CategoryId; roundKey: string }) {
  const [shown, setShown] = useState<string | null>(roundKey);
  useEffect(() => {
    setShown(roundKey);
    const t = setTimeout(() => setShown(null), 1700);
    return () => clearTimeout(t);
  }, [roundKey]);
  if (shown !== roundKey) return null;
  return (
    <div className="round-intro" onClick={() => setShown(null)}>
      <div className="round-intro-icon">{CATEGORY_ICON[category]}</div>
      <div className="round-intro-name">{CATEGORY_INFO[category].name}</div>
    </div>
  );
}

/** Konfetti i ren CSS, några dussin bitar. */
export function Confetti({ count = 60 }: { count?: number }) {
  const pieces = useRef(
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 1.2,
      duration: 2.2 + Math.random() * 1.8,
      color: ["#e5484d", "#3e7bfa", "#2fb171", "#f2b705", "#a78bfa", "#ff8fab"][i % 6],
      rotate: Math.random() * 360,
      size: 6 + Math.random() * 6,
    })),
  ).current;
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            background: p.color,
            transform: `rotate(${p.rotate}deg)`,
            width: p.size,
            height: p.size * 0.45,
          }}
        />
      ))}
    </div>
  );
}

/** Poängruta som studsar och visar "+3" när poängen ändras. */
export function ScoreBox({ name, score, color }: { name: string; score: number; color: string }) {
  const prev = useRef(score);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    if (score !== prev.current) {
      setDelta({ n: score - prev.current, key: Date.now() });
      prev.current = score;
      const t = setTimeout(() => setDelta(null), 1800);
      return () => clearTimeout(t);
    }
  }, [score]);
  return (
    <div className={`score ${delta ? "bump" : ""}`} key={delta?.key} style={{ background: color }}>
      <span>{name}</span>
      <strong>{score}</strong>
      {delta && <em className={`score-delta ${delta.n < 0 ? "neg" : ""}`}>{delta.n > 0 ? `+${delta.n}` : delta.n}</em>}
    </div>
  );
}
