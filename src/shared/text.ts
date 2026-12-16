/** Gör om ett svar till en jämförbar form: gemener, utan accenter, skiljetecken och dubbla mellanslag. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " och ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Redigeringsavstånd där även två bokstäver som bytt plats räknas som ett fel. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Hur många stavfel som tolereras för ett svar av en viss längd. */
function tolerance(len: number): number {
  if (len >= 9) return 2;
  if (len >= 5) return 1;
  return 0;
}

/**
 * Hur nära gissningen ligger något av de godkända alternativen:
 * 0 = exakt (efter normalisering), 1–2 = stavfel, null = inte samma svar.
 */
export function matchDistance(guess: string, accepted: string[]): number | null {
  const g = normalize(guess);
  if (!g) return null;
  const gNoSpace = g.replace(/ /g, "");
  let best: number | null = null;
  for (const a of accepted) {
    const n = normalize(a);
    if (!n) continue;
    const dist = n === g || n.replace(/ /g, "") === gNoSpace ? 0 : editDistance(n, g);
    if (dist <= tolerance(n.length) && (best === null || dist < best)) best = dist;
  }
  return best;
}

/** Är gissningen samma svar som något av de godkända alternativen (med lite stavfel tillåtet)? */
export function matches(guess: string, accepted: string[]): boolean {
  return matchDistance(guess, accepted) !== null;
}

/** Vilket av flera svar gissningen ligger närmast, eller null om inget passar. */
export function bestMatch(guess: string, candidates: string[][]): number | null {
  let bestIndex: number | null = null;
  let bestDist = Infinity;
  candidates.forEach((accepted, i) => {
    const d = matchDistance(guess, accepted);
    if (d !== null && d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  });
  return bestIndex;
}
