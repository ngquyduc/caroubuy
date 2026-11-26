import type { TrackedProduct } from "./types";
import { toSGD, type Rates } from "./lib/fx";
import { escapeHtml, money, shortDate } from "./lib/format";
import { sparkline } from "./lib/sparkline";
import { computeStats, describe, inflatedDiscount } from "./lib/stats";

const COLLAPSED_KEY = "ui:collapsed";

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif; }
button { font: inherit; cursor: pointer; }
.card { width: 272px; background: #fff; color: #1d1d1f; border: 1px solid rgba(0,0,0,.12);
  border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.08); padding: 10px 14px 12px;
  font-size: 12px; line-height: 1.4; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.brand { font-size: 11px; color: #86868b; font-weight: 600; }
.icon { border: none; background: none; color: #86868b; font-size: 16px; line-height: 1; padding: 0 2px; }
.price { font-size: 20px; font-weight: 600; }
.approx { font-size: 12px; font-weight: 400; color: #86868b; margin-left: 6px; }
.verdict { display: flex; align-items: center; gap: 6px; margin-top: 2px; font-size: 13px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #aeaeb2; display: inline-block; flex: none; }
.dot.good { background: #34c759; }
.dot.high { background: #ff9f0a; }
.detail { margin: 2px 0 8px; color: #6e6e73; }
.range { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding-top: 8px;
  border-top: 1px solid rgba(0,0,0,.08); }
.range span { display: block; color: #86868b; font-size: 11px; }
.range small { display: block; color: #86868b; font-size: 10px; }
.spark { display: block; width: 100%; height: 40px; color: #0071e3; margin: 6px 0 8px; }
.note { background: #fff8e6; border-radius: 6px; padding: 6px 8px; margin: 0 0 8px; color: #6b4e00; }
footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
footer button { border: 1px solid rgba(0,0,0,.15); background: #fff; color: #1d1d1f;
  border-radius: 6px; padding: 4px 10px; }
footer button.on { background: #1d1d1f; color: #fff; border-color: #1d1d1f; }
footer small { color: #86868b; font-size: 11px; }
.pill { display: flex; align-items: center; gap: 6px; border: 1px solid rgba(0,0,0,.12);
  background: #fff; color: #1d1d1f; border-radius: 999px; padding: 6px 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,.08); font-size: 12px; }
@media (prefers-color-scheme: dark) {
  .card, .pill, footer button { background: #1c1c1e; color: #f5f5f7; border-color: rgba(255,255,255,.16); }
  footer button.on { background: #f5f5f7; color: #1c1c1e; }
  .range { border-color: rgba(255,255,255,.1); }
  .note { background: #3a2f12; color: #ffd98a; }
  .spark { color: #0a84ff; }
}
`;

export class Panel {
  private host = document.createElement("div");
  private root: ShadowRoot;
  private collapsed = false;
  private product?: TrackedProduct;
  private rates?: Rates;

  constructor() {
    this.host.id = "buywise-panel";
    this.host.style.cssText =
      "all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483646;";
    this.root = this.host.attachShadow({ mode: "open" });
    this.root.addEventListener("click", (e) => this.onClick(e));
    document.documentElement.appendChild(this.host);
    chrome.storage.local.get(COLLAPSED_KEY).then((v) => {
      this.collapsed = Boolean(v[COLLAPSED_KEY]);
      this.draw();
    });
  }

  show(product: TrackedProduct, rates: Rates) {
    this.product = product;
    this.rates = rates;
    this.host.style.display = "";
    this.attach();
    this.draw();
  }

  /** React/Next pages can wipe nodes they didn't render when they hydrate; put the panel back. */
  attach() {
    if (!this.host.isConnected) document.documentElement.appendChild(this.host);
  }

  hide() {
    this.host.style.display = "none";
  }

  remove() {
    this.host.remove();
  }

  private async onClick(e: Event) {
    const action = (e.target as Element).closest("[data-act]")?.getAttribute("data-act");
    if (action === "collapse" || action === "expand") {
      this.collapsed = action === "collapse";
      await chrome.storage.local.set({ [COLLAPSED_KEY]: this.collapsed });
      this.draw();
    } else if (action === "watch" && this.product) {
      const res = await chrome.runtime.sendMessage({
        type: "setWatch",
        key: this.product.key,
        watched: !this.product.watched,
      });
      if (res?.product) {
        this.product = res.product;
        this.draw();
      }
    }
  }

  private draw() {
    const p = this.product;
    if (!p || !this.rates) return;
    const stats = computeStats(p.history);
    if (!stats) return;
    const { headline, detail } = describe(stats);
    const cur = p.currency;
    const sgd = cur === "SGD" ? null : toSGD(stats.current, cur, this.rates);
    const approx = sgd === null ? "" : `<span class="approx">≈ ${money(sgd, "SGD")}</span>`;

    if (this.collapsed) {
      this.root.innerHTML = `<style>${CSS}</style>
        <button class="pill" data-act="expand" title="Show BuyWise">
          <span class="dot ${stats.verdict}"></span>${money(stats.current, cur)} · ${escapeHtml(headline)}
        </button>`;
      return;
    }

    const range =
      stats.points >= 2
        ? `<div class="range">
            <div><span>Lowest</span>${money(stats.min, cur)}<small>${shortDate(stats.minAt)}</small></div>
            <div><span>Typical</span>${money(stats.avg, cur)}</div>
            <div><span>Highest</span>${money(stats.max, cur)}</div>
          </div>${sparkline(p.history)}`
        : "";
    const note = inflatedDiscount(stats, p.originalPrice)
      ? `<p class="note">Shown as reduced from ${money(p.originalPrice!, cur)}, but it hasn't been above ${money(stats.max, cur)} in ${Math.round(stats.spanDays)} days of tracking.</p>`
      : "";

    this.root.innerHTML = `<style>${CSS}</style>
      <section class="card" role="complementary" aria-label="BuyWise price history">
        <header>
          <span class="brand">BuyWise</span>
          <button class="icon" data-act="collapse" title="Minimise" aria-label="Minimise">–</button>
        </header>
        <div class="price">${money(stats.current, cur)}${approx}</div>
        <div class="verdict"><span class="dot ${stats.verdict}"></span><strong>${escapeHtml(headline)}</strong></div>
        <p class="detail">${escapeHtml(detail)}</p>
        ${range}
        ${note}
        <footer>
          <button data-act="watch" class="${p.watched ? "on" : ""}">${p.watched ? "Watching" : "Watch price"}</button>
          <small>Since ${shortDate(p.firstSeen)}</small>
        </footer>
      </section>`;
  }
}
