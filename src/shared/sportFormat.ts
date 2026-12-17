/**
 * Tolkar en gissning på ett rekord. Meter: "8,95" eller "8.95". Tid: "9,58", "1:40.91"
 * eller "2:00:35" (timmar:minuter:sekunder). Ger null om det inte går att läsa.
 */
export function parseRecord(input: string, unit: "m" | "s"): number | null {
  const t = input.trim().replace(/,/g, ".").replace(/\s+/g, "").replace(/(m|s|sek)$/i, "");
  if (!t) return null;
  if (unit === "m" || !/[:]/.test(t)) {
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    const v = Number(t);
    return Number.isFinite(v) && v > 0 ? v : null;
  }
  const parts = t.split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;
  const nums = parts.map(Number);
  const v = nums.reduce((sum, n) => sum * 60 + n, 0);
  return v > 0 ? Math.round(v * 100) / 100 : null;
}

/** Visar ett rekord: "8,95 m", "9,58 s", "1.40,91" eller "1.59.30". */
export function formatRecord(value: number, unit: "m" | "s"): string {
  if (unit === "m") return `${value.toFixed(2).replace(".", ",")} m`;
  if (value < 60) return `${value.toFixed(2).replace(".", ",")} s`;
  const h = Math.floor(value / 3600);
  const m = Math.floor((value % 3600) / 60);
  const sec = value % 60;
  const ss = Number.isInteger(sec) ? String(sec).padStart(2, "0") : sec.toFixed(2).padStart(5, "0").replace(".", ",");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
