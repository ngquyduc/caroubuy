import type { TrackedProduct } from "./types";
import type { Rates } from "./lib/fx";
import { toSGD } from "./lib/fx";
import { escapeHtml, money } from "./lib/format";
import { listProducts } from "./lib/store";
import { computeStats, describe } from "./lib/stats";
import { siteName } from "./sites";

const RECENT_LIMIT = 15;
const app = document.getElementById("app")!;

function changeSinceWatched(p: TrackedProduct, current: number): string {
  if (!p.watched || !p.watchedPrice || p.watchedPrice === current) return "";
  const pct = Math.round((current / p.watchedPrice - 1) * 100);
  if (pct === 0) return "";
  const cls = pct < 0 ? "down" : "up";
  return ` · <span class="${cls}">${pct < 0 ? "▼" : "▲"} ${Math.abs(pct)}% since watched</span>`;
}

function row(p: TrackedProduct, rates: Rates): string {
  const stats = computeStats(p.history);
  if (!stats) return "";
  const { headline } = describe(stats);
  const sgd = p.currency === "SGD" ? null : toSGD(stats.current, p.currency, rates);
  const price = money(stats.current, p.currency) + (sgd === null ? "" : ` ≈ ${money(sgd, "SGD")}`);
  const thumb = p.image
    ? `<img src="${escapeHtml(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : `<div class="noimg"></div>`;
  const action = p.watched
    ? `<button class="x" data-unwatch="${escapeHtml(p.key)}" title="Stop watching" aria-label="Stop watching">×</button>`
    : `<button class="x" data-remove="${escapeHtml(p.key)}" title="Forget this item" aria-label="Forget this item">×</button>`;
  return `<li>
    <a href="${escapeHtml(p.url)}" target="_blank" rel="noreferrer">
      ${thumb}
      <div class="body">
        <div class="title">${escapeHtml(p.title)}</div>
        <div class="meta"><span class="dot ${stats.verdict}"></span>${escapeHtml(headline)} · ${price}${changeSinceWatched(p, stats.current)}</div>
        <div class="site">${siteName(p.site)}${p.condition ? ` · ${escapeHtml(p.condition)}` : ""}</div>
      </div>
    </a>
    ${action}
  </li>`;
}

async function render() {
  const [products, ratesRes] = await Promise.all([
    listProducts(),
    chrome.runtime.sendMessage({ type: "rates" }) as Promise<{ rates: Rates }>,
  ]);
  const rates = ratesRes.rates;
  const watched = products.filter((p) => p.watched).sort((a, b) => b.lastSeen - a.lastSeen);
  const recent = products
    .filter((p) => !p.watched)
    .sort((a, b) => b.lastSeen - a.lastSeen)
    .slice(0, RECENT_LIMIT);

  if (products.length === 0) {
    app.innerHTML = `<p class="empty">Open a product on Shopee, Lazada, Carousell or Taobao and BuyWise will start tracking its price.</p>`;
    return;
  }

  app.innerHTML = `
    <h2>Watching <span>${watched.length}</span></h2>
    ${watched.length ? `<ul>${watched.map((p) => row(p, rates)).join("")}</ul>` : `<p class="empty">Press “Watch price” on a product page to keep it here.</p>`}
    ${recent.length ? `<h2>Recently viewed</h2><ul>${recent.map((p) => row(p, rates)).join("")}</ul>` : ""}
    ${rates.live ? "" : `<p class="foot">Currency conversion is approximate (offline rates).</p>`}`;
}

app.addEventListener("click", async (e) => {
  const btn = (e.target as Element).closest("button");
  if (!btn) return;
  e.preventDefault();
  const unwatch = btn.getAttribute("data-unwatch");
  const remove = btn.getAttribute("data-remove");
  if (unwatch) await chrome.runtime.sendMessage({ type: "setWatch", key: unwatch, watched: false });
  if (remove) await chrome.runtime.sendMessage({ type: "remove", key: remove });
  await render();
});

void render();
