import type { Message, Snapshot } from "./types";
import { FALLBACK_RATES, fetchRates, type Rates } from "./lib/fx";
import { deleteProduct, getProduct, pruneStale, putProduct } from "./lib/store";
import { applySnapshot } from "./lib/track";
import { DAY } from "./lib/stats";

const RATES_KEY = "fx";
const RATES_TTL = 12 * 3_600_000;
const PRUNE_KEY = "meta:lastPrune";

chrome.runtime.onMessage.addListener((msg: Message, _sender, sendResponse) => {
  handle(msg).then(sendResponse, (err) => sendResponse({ error: String(err) }));
  return true; // keep the channel open for the async reply
});

async function handle(msg: Message) {
  switch (msg.type) {
    case "observe":
      return observe(msg.snapshot);
    case "setWatch":
      return setWatch(msg.key, msg.watched);
    case "remove":
      await deleteProduct(msg.key);
      return { ok: true };
    case "rates":
      return { rates: await getRates() };
  }
}

async function observe(snapshot: Snapshot) {
  const key = `${snapshot.site}:${snapshot.productId}`;
  const product = applySnapshot(await getProduct(key), snapshot);
  await putProduct(product);
  void maybePrune();
  return { product, rates: await getRates() };
}

async function setWatch(key: string, watched: boolean) {
  const product = await getProduct(key);
  if (!product) return { product: undefined };
  const current = product.history[product.history.length - 1]?.price;
  const updated = {
    ...product,
    watched,
    watchedAt: watched ? Date.now() : undefined,
    watchedPrice: watched ? current : undefined,
  };
  await putProduct(updated);
  return { product: updated };
}

async function getRates(): Promise<Rates> {
  const stored = (await chrome.storage.local.get(RATES_KEY))[RATES_KEY] as Rates | undefined;
  if (stored?.live && Date.now() - stored.fetchedAt < RATES_TTL) return stored;
  const fresh = await fetchRates();
  if (fresh) {
    await chrome.storage.local.set({ [RATES_KEY]: fresh });
    return fresh;
  }
  return stored ?? { rates: FALLBACK_RATES, fetchedAt: 0, live: false };
}

async function maybePrune() {
  const last = ((await chrome.storage.local.get(PRUNE_KEY))[PRUNE_KEY] as number) ?? 0;
  if (Date.now() - last < DAY) return;
  await chrome.storage.local.set({ [PRUNE_KEY]: Date.now() });
  await pruneStale();
}
