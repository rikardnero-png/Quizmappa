import type { CategoryId } from "../shared/types";

/** Linjeikoner (24×24, 2 px streck). En sökväg per ikon. */
const PATHS = {
  // Kategorier
  resan: "M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 6.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z",
  topp10: "M4 6h16M4 12h11M4 18h7",
  tidslinjen: "M6 3h12M6 21h12M7 3c0 6 10 8 10 18M17 3c0 6-10 8-10 18",
  procenten: "M19 5L5 19M7 5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM17 15a2 2 0 1 0 0 4a2 2 0 1 0 0-4z",
  hjarnslappet: "M13 2L4 14h7l-1 8 9-12h-7z",
  litar: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  duellen: "M4 4l10 10M4 4h4M4 4v4M20 4L10 14M20 4h-4M20 4v4M8 16l-4 4M16 16l4 4M7 13l4 4M17 13l-4 4",
  pingpong: "M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM15 15l6 6M19.5 4.5a1.5 1.5 0 1 0 0.01 0",
  narmast: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18",
  musik: "M9 18V5l12-2v13M6 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM18 13a3 3 0 1 0 0 6a3 3 0 1 0 0-6z",
  flocken: "M9 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 0 1 0 7M22 21c0-3-2-5-4.5-5.7",
  tiokampen: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z",
  sport: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  budkrig: "M14 3l7 7M10 7l7 7M12 5l-5 5M19 12l-5 5M9 12l-6 6M13 21h8",
  skalan: "M12 3v18M7 21h10M4 7h16M4 7l-2.5 6a2.5 2.5 0 0 0 5 0zM20 7l-2.5 6a2.5 2.5 0 0 0 5 0z",
  girig: "M12 4c3.9 0 7 1.3 7 3s-3.1 3-7 3-7-1.3-7-3 3.1-3 7-3zM5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5",
  hinderbana: "M3 21h18M12 21v-7M9 21v-4h6v4M12 14c-3-3-4-4.5-4-6.5a4 4 0 0 1 8 0c0 2-1 3.5-4 6.5z",
  film: "M4 5h16v14H4zM4 9h16M8 5l2 4M13 5l2 4M18 5l2 4M10 12.5v4l3.5-2z",
  knuffrummen: "M4 9h12a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM7.5 9V6.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V9M7 9v11M13 9v11M21 5v15",
  datten: "M9 21c-3-3-5-6-5-9M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4-2 7-5 7H9M20 4l1.5-1.5M21 8h2",
  final: "M5 21V4M5 4h11l-2 4 2 4H5",
  // Boosters
  joker: "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 8l1.5 3 3 .5-2.2 2 .6 3-2.9-1.5-2.9 1.5.6-3-2.2-2 3-.5z",
  sabotage: "M11 6a7 7 0 1 0 2 0M12 6V3h3M17 2l1 1M19 5h1",
  stold: "M3 11h18M5 11l1.5-5h11L19 11M7 15a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM17 15a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM9 17h6",
  // Gränssnitt
  back: "M15 6l-6 6 6 6",
  soundOn: "M11 5L6 9H3v6h3l5 4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12",
  soundOff: "M11 5L6 9H3v6h3l5 4zM16 9l6 6M22 9l-6 6",
  check: "M5 12l5 5L20 7",
  plus: "M12 5v14M5 12h14",
  share: "M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5",
  kids: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM9 10h.01M15 10h.01M9 14.5c1.5 1.5 4.5 1.5 6 0",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, strokeWidth = 2, className }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** En egen färg per kategori, för ikonrutan. */
export const CATEGORY_COLOR: Record<CategoryId | "final", string> = {
  resan: "#e978c8",
  topp10: "#e8c46a",
  tidslinjen: "#6fd6a8",
  procenten: "#eeaa6c",
  hjarnslappet: "#a99cf0",
  litar: "#6fd6e4",
  duellen: "#ee8a8f",
  pingpong: "#6fd6c8",
  narmast: "#6fd6a8",
  musik: "#e978c8",
  flocken: "#e8c46a",
  tiokampen: "#eeaa6c",
  sport: "#6fd6e4",
  budkrig: "#a99cf0",
  skalan: "#ee8a8f",
  girig: "#6fd6c8",
  hinderbana: "#e978c8",
  film: "#ee8a8f",
  knuffrummen: "#e978c8",
  datten: "#eeaa6c",
  final: "#e8c46a",
};

/** Kategoriikonen i en färgad ruta. */
export function CategoryIcon({ id, size = 40, className = "" }: { id: CategoryId | "final"; size?: number; className?: string }) {
  return (
    <span
      className={`cat-icon ${className}`}
      style={{ width: size, height: size, color: CATEGORY_COLOR[id], background: `${CATEGORY_COLOR[id]}2b`, borderRadius: Math.round(size * 0.32) }}
    >
      <Icon name={id} size={Math.round(size * 0.55)} strokeWidth={2.2} />
    </span>
  );
}
