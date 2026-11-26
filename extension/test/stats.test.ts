import { describe as group, expect, it } from "vitest";
import {
  DAY,
  MIN_GAP,
  addPoint,
  computeStats,
  describe,
  inflatedDiscount,
} from "../src/lib/stats";
import type { PricePoint } from "../src/types";

const T0 = Date.UTC(2026, 9, 1);
const at = (day: number, price: number): PricePoint => ({ t: T0 + day * DAY, price });

group("addPoint", () => {
  it("skips a same-price revisit within the gap", () => {
    const h = [at(0, 10)];
    expect(addPoint(h, { t: T0 + MIN_GAP - 1, price: 10 })).toBe(h);
  });

  it("records a same-price revisit after the gap, and any price change", () => {
    expect(addPoint([at(0, 10)], { t: T0 + MIN_GAP, price: 10 })).toHaveLength(2);
    expect(addPoint([at(0, 10)], { t: T0 + 1, price: 9 })).toHaveLength(2);
  });
});

group("computeStats", () => {
  it("is 'new' on a first visit", () => {
    const s = computeStats([at(0, 10)], T0 + DAY)!;
    expect(s.verdict).toBe("new");
    expect(describe(s).headline).toBe("Just started tracking");
  });

  it("calls a stable price typical once there's a few days of history", () => {
    const s = computeStats([at(0, 10), at(5, 10)], T0 + 6 * DAY)!;
    expect(s.verdict).toBe("normal");
    expect(describe(s).detail).toBe("Unchanged for 6 days.");
  });

  it("calls the lowest price seen good", () => {
    const s = computeStats([at(0, 100), at(10, 120), at(20, 90)], T0 + 21 * DAY)!;
    expect(s.verdict).toBe("good");
    expect(s.min).toBe(90);
    expect(s.minAt).toBe(at(20, 90).t);
  });

  it("calls a price well above the time-weighted average high", () => {
    // Sat at 100 for 30 days, jumped to 120 yesterday.
    const s = computeStats([at(0, 100), at(30, 120)], T0 + 31 * DAY)!;
    expect(s.avg).toBeGreaterThan(100);
    expect(s.avg).toBeLessThan(102);
    expect(s.verdict).toBe("high");
    expect(describe(s).detail).toMatch(/About 1[89]% above/);
  });

  it("ignores points outside the window", () => {
    const s = computeStats([at(0, 50), at(300, 100)], T0 + 301 * DAY)!;
    expect(s.min).toBe(100);
  });
});

group("inflatedDiscount", () => {
  it("flags a 'was' price never seen in two weeks of tracking", () => {
    const s = computeStats([at(0, 50), at(10, 49)], T0 + 20 * DAY)!;
    expect(inflatedDiscount(s, 99)).toBe(true);
  });

  it("stays quiet without enough history or when the was-price was real", () => {
    const short = computeStats([at(0, 50)], T0 + 3 * DAY)!;
    expect(inflatedDiscount(short, 99)).toBe(false);
    const real = computeStats([at(0, 99), at(10, 50)], T0 + 20 * DAY)!;
    expect(inflatedDiscount(real, 99)).toBe(false);
  });
});
