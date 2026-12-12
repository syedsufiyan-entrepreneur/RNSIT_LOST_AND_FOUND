// TypeScript mirror of the SQL scoring in compute_matches(). Used for unit tests and documentation.
// The authoritative score is computed in PostgreSQL (pg_trgm similarity); this uses trigram sets to match.
export const WEIGHTS = { name: 30, category: 20, color_brand: 15, description: 15, date: 10, location: 10 } as const;
export const THRESHOLD = Number(process.env.MATCH_THRESHOLD ?? 40);

function trigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)) {
    const p = `  ${w} `;
    for (let i = 0; i < p.length - 2; i++) out.add(p.slice(i, i + 3));
  }
  return out;
}
export function similarity(a: string, b: string): number {
  const A = trigrams(a), B = trigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0; A.forEach((t) => B.has(t) && inter++);
  return inter / (A.size + B.size - inter);
}
export interface Candidate { item_name: string; category: string; description: string; brand?: string | null; color?: string | null; event_date: string; location: string; distinguishing_features?: string | null }
const days = (a: string, b: string) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000);

export function scoreMatch(a: Candidate, b: Candidate) {
  const name = similarity(a.item_name, b.item_name);
  const category = a.category === b.category ? 1 : 0;
  const sameColor = (a.color ?? "").toLowerCase() === (b.color ?? "x").toLowerCase() ? 1 : 0;
  const color_brand = !a.brand || !b.brand ? sameColor : 0.5 * sameColor + (a.brand.toLowerCase() === b.brand.toLowerCase() ? 0.5 : 0);
  const description = Math.min(1, 2 * similarity(`${a.description} ${a.distinguishing_features ?? ""}`, `${b.description} ${b.distinguishing_features ?? ""}`));
  const date = Math.max(0, 1 - days(a.event_date, b.event_date) / 14);
  const location = Math.min(1, 1.5 * similarity(a.location, b.location));
  const parts = { name, category, color_brand, description, date, location };
  const total = Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + w * parts[k as keyof typeof parts], 0) / 100 * 100;
  return { score: Math.round(total * 100) / 100, parts, isMatch: total >= THRESHOLD };
}
