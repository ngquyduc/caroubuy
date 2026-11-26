import type { TrackedProduct } from "../types";
import { DAY } from "./stats";

const PREFIX = "p:";
/** Products you never starred are dropped after this long without a visit. */
const UNWATCHED_TTL = 180 * DAY;

export async function getProduct(key: string): Promise<TrackedProduct | undefined> {
  const id = PREFIX + key;
  const result = await chrome.storage.local.get(id);
  return result[id] as TrackedProduct | undefined;
}

export async function putProduct(product: TrackedProduct): Promise<void> {
  await chrome.storage.local.set({ [PREFIX + product.key]: product });
}

export async function deleteProduct(key: string): Promise<void> {
  await chrome.storage.local.remove(PREFIX + key);
}

export async function listProducts(): Promise<TrackedProduct[]> {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all)
    .filter(([k]) => k.startsWith(PREFIX))
    .map(([, v]) => v as TrackedProduct);
}

export async function pruneStale(now = Date.now()): Promise<number> {
  const stale = (await listProducts()).filter(
    (p) => !p.watched && now - p.lastSeen > UNWATCHED_TTL
  );
  if (stale.length) await chrome.storage.local.remove(stale.map((p) => PREFIX + p.key));
  return stale.length;
}
