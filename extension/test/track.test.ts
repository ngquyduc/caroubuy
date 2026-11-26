import { describe, expect, it } from "vitest";
import { applySnapshot } from "../src/lib/track";
import type { Snapshot } from "../src/types";

const snap: Snapshot = {
  site: "lazada",
  productId: "1",
  url: "https://www.lazada.sg/products/x-i1.html",
  title: "Thing",
  price: 10,
  currency: "SGD",
  image: "//laz-img-sg.alicdn.com/p/a.jpg",
};

describe("applySnapshot", () => {
  it("creates a product with an absolute image URL", () => {
    const p = applySnapshot(undefined, snap, 1000);
    expect(p).toMatchObject({ key: "lazada:1", image: "https://laz-img-sg.alicdn.com/p/a.jpg", watched: false });
    expect(p.history).toEqual([{ t: 1000, price: 10 }]);
  });

  it("keeps watch state and appends price changes", () => {
    const first = { ...applySnapshot(undefined, snap, 1000), watched: true };
    const next = applySnapshot(first, { ...snap, price: 8, image: undefined }, 2000);
    expect(next.watched).toBe(true);
    expect(next.image).toBe("https://laz-img-sg.alicdn.com/p/a.jpg");
    expect(next.history.map((h) => h.price)).toEqual([10, 8]);
    expect(next.firstSeen).toBe(1000);
    expect(next.lastSeen).toBe(2000);
  });
});
