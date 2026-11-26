import type { PageData, SiteAdapter, Snapshot, TrackedProduct } from "./types";
import type { Rates } from "./lib/fx";
import { siteFor } from "./sites";
import { Panel } from "./panel";

const adapter = siteFor(location.hostname);
const POLL_MS = 700;
const GIVE_UP_MS = 20_000;

let lastHref = "";
let lastProductId: string | null = null;
let run = 0;
let panel: Panel | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function read(site: SiteAdapter, url: URL): PageData | null {
  try {
    return site.extract(document, url);
  } catch (err) {
    console.debug("[BuyWise] could not read page", err);
    return null;
  }
}

const signature = (d: PageData) => `${d.title}|${d.price}|${d.currency}`;

/**
 * Shopee, Lazada and Taobao render client-side and swap products without a
 * page load, so wait until the same reading comes back twice in a row before
 * trusting it. That avoids recording the previous product's price.
 */
async function track(site: SiteAdapter, url: URL, productId: string, myRun: number) {
  const deadline = Date.now() + GIVE_UP_MS;
  let previous = "";
  while (Date.now() < deadline) {
    await sleep(POLL_MS);
    if (myRun !== run) return;
    const data = read(site, url);
    if (!data) continue;
    const sig = signature(data);
    if (sig !== previous) {
      previous = sig;
      continue;
    }
    const snapshot: Snapshot = {
      ...data,
      site: site.id,
      productId,
      url: site.canonicalUrl(url, productId),
    };
    const res = (await chrome.runtime.sendMessage({ type: "observe", snapshot })) as
      | { product: TrackedProduct; rates: Rates }
      | { error: string };
    if (myRun !== run) return;
    if ("error" in res) {
      console.debug("[BuyWise]", res.error);
      return;
    }
    panel ??= new Panel();
    panel.show(res.product, res.rates);
    return;
  }
}

function onLocation() {
  if (!adapter) return;
  panel?.attach();
  if (location.href === lastHref) return;
  lastHref = location.href;
  const url = new URL(location.href);
  const productId = adapter.productId(url);
  // Shops rewrite tracking params into the URL after load; same product, nothing to do.
  if (productId && productId === lastProductId) return;
  lastProductId = productId;
  const myRun = ++run;
  if (!productId) {
    panel?.remove();
    panel = null;
    return;
  }
  panel?.hide();
  void track(adapter, url, productId, myRun);
}

if (adapter) {
  onLocation();
  // Client-side navigation doesn't fire a load; poll the URL cheaply instead.
  setInterval(onLocation, 1000);
}
