import type { PricePoint } from "../types";

export const DAY = 86_400_000;
/** Re-visits at the same price within this gap don't add a point. */
export const MIN_GAP = 6 * 3_600_000;
const MAX_POINTS = 400;

export function addPoint(history: PricePoint[], point: PricePoint): PricePoint[] {
  const last = history[history.length - 1];
  if (last && last.price === point.price && point.t - last.t < MIN_GAP) {
    return history;
  }
  const next = [...history, point];
  return next.length > MAX_POINTS ? next.slice(next.length - MAX_POINTS) : next;
}

export type Verdict = "new" | "good" | "normal" | "high";

export interface Stats {
  current: number;
  min: number;
  /** When the lowest price was most recently seen. */
  minAt: number;
  max: number;
  /** Time-weighted average: a price that held for a week counts more than one seen for an hour. */
  avg: number;
  spanDays: number;
  changes: number;
  points: number;
  verdict: Verdict;
}

export function computeStats(
  history: PricePoint[],
  now = Date.now(),
  windowDays = 180
): Stats | null {
  if (history.length === 0) return null;
  const cutoff = now - windowDays * DAY;
  let points = history.filter((p) => p.t >= cutoff);
  if (points.length === 0) points = [history[history.length - 1]];

  const current = history[history.length - 1].price;
  let min = Infinity;
  let minAt = 0;
  let max = -Infinity;
  let weighted = 0;
  let totalWeight = 0;
  let changes = 0;
  points.forEach((p, i) => {
    if (p.price <= min) {
      min = p.price;
      minAt = p.t;
    }
    max = Math.max(max, p.price);
    const end = points[i + 1]?.t ?? now;
    const weight = Math.max(end - p.t, 1);
    weighted += p.price * weight;
    totalWeight += weight;
    if (i > 0 && p.price !== points[i - 1].price) changes++;
  });
  const avg = weighted / totalWeight;
  const spanDays = (now - points[0].t) / DAY;

  let verdict: Verdict;
  if (changes === 0 && spanDays < 3) verdict = "new";
  else if ((max - min) / max < 0.02) verdict = "normal";
  else if (current <= min * 1.02) verdict = "good";
  else if (current >= avg * 1.05) verdict = "high";
  else verdict = "normal";

  return { current, min, minAt, max, avg, spanDays, changes, points: points.length, verdict };
}

export function describe(s: Stats): { headline: string; detail: string } {
  const days = Math.max(1, Math.round(s.spanDays));
  const span = days === 1 ? "1 day" : `${days} days`;
  switch (s.verdict) {
    case "new":
      return {
        headline: "Just started tracking",
        detail: "BuyWise notes the price each time you visit. Check back to see how it moves.",
      };
    case "good":
      return {
        headline: "Good price",
        detail:
          s.current <= s.min
            ? `Lowest price seen in ${span}.`
            : `Close to the lowest seen in ${span}.`,
      };
    case "high": {
      const pct = Math.round((s.current / s.avg - 1) * 100);
      return {
        headline: "Higher than usual",
        detail: `About ${pct}% above its typical price. Consider waiting.`,
      };
    }
    default:
      return s.changes === 0
        ? { headline: "Typical price", detail: `Unchanged for ${span}.` }
        : { headline: "Typical price", detail: `Within its usual range over ${span}.` };
  }
}

/**
 * Shops often show a struck-through "was" price the item never sold at.
 * Flag it once there's enough history to say so with some confidence.
 */
export function inflatedDiscount(s: Stats, originalPrice?: number): boolean {
  return (
    originalPrice !== undefined &&
    originalPrice > s.current &&
    s.spanDays >= 14 &&
    s.max < originalPrice * 0.9
  );
}
