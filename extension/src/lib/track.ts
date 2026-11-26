import { productKey, type Snapshot, type TrackedProduct } from "../types";
import { absoluteUrl } from "./extract";
import { addPoint } from "./stats";

/** Fold a fresh page reading into the stored product (pure, for testability). */
export function applySnapshot(
  existing: TrackedProduct | undefined,
  s: Snapshot,
  now = Date.now()
): TrackedProduct {
  const point = { t: now, price: s.price };
  // Shops often give protocol-relative image URLs, which break in the popup.
  const image = absoluteUrl(s.image);
  if (!existing) {
    return {
      key: productKey(s.site, s.productId),
      site: s.site,
      productId: s.productId,
      url: s.url,
      title: s.title,
      currency: s.currency,
      image,
      seller: s.seller,
      condition: s.condition,
      originalPrice: s.originalPrice,
      history: [point],
      firstSeen: now,
      lastSeen: now,
      watched: false,
    };
  }
  return {
    ...existing,
    url: s.url,
    title: s.title,
    currency: s.currency,
    image: image ?? existing.image,
    seller: s.seller ?? existing.seller,
    condition: s.condition ?? existing.condition,
    originalPrice: s.originalPrice,
    history: addPoint(existing.history, point),
    lastSeen: now,
  };
}
