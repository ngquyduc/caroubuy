import type { PricePoint } from "../types";

/** A step line: each price holds until the next one was seen. */
export function sparkline(
  history: PricePoint[],
  now = Date.now(),
  width = 244,
  height = 40
): string {
  if (history.length === 0) return "";
  const t0 = history[0].t;
  const t1 = Math.max(now, t0 + 1);
  const prices = history.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = 4;
  const x = (t: number) => ((t - t0) / (t1 - t0)) * width;
  const y = (p: number) =>
    hi === lo ? height / 2 : pad + (1 - (p - lo) / (hi - lo)) * (height - pad * 2);

  let d = `M0 ${y(history[0].price).toFixed(1)}`;
  for (let i = 1; i < history.length; i++) {
    const xi = x(history[i].t).toFixed(1);
    d += ` H${xi} V${y(history[i].price).toFixed(1)}`;
  }
  d += ` H${width}`;
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}
