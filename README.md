# BuyWise

A browser extension that helps you decide whether to buy now or wait. It
remembers the price of every product you look at on **Shopee, Lazada,
Carousell and Taobao/Tmall**. Next time you open a product, it shows that
item's price history and a plain verdict.

Everything stays in your browser (`chrome.storage.local`). There is no
account and no server. The only network call is a twice-daily currency-rate
fetch, so Taobao prices can be shown in S$.

## What it shows on a product page

- **Current price**, with an approximate S$ conversion for foreign currencies.
- **Verdict**: *Good price* (at or near the lowest seen), *Typical price*,
  *Higher than usual* (5%+ above its time-weighted average), or *Just
  started tracking*.
- **Lowest / typical / highest** prices seen, plus a step chart of the history.
- **Discount check**: after two weeks of tracking, warns when the
  struck-through "was" price is one the item never actually sold at.
- **Watch price**: keeps the item in the toolbar popup and shows how much the
  price has moved since you started watching.

History builds from your own visits. Re-visits at the same price within 6
hours are ignored. Items you never watched are forgotten after 180 days
without a visit.

## Develop

```bash
cd extension
npm install
npm run build      # or: npm run dev (rebuilds on save)
npm test
npm run typecheck
```

Load it in Chrome: `chrome://extensions` → turn on Developer mode → **Load
unpacked** → choose `extension/dist`.

## Layout

```
extension/
  src/sites/      one reader per shop: URL → product id, page → price/title/image
  src/lib/        price parsing, history stats + verdict, storage, FX
  src/content.ts  runs on product pages; waits for SPA pages to settle, then records
  src/panel.ts    the on-page panel (shadow DOM, so shop CSS can't leak in)
  src/popup.ts    toolbar popup: watching + recently viewed
  static/         manifest.json, popup.html/css
```

Each reader tries the page's schema.org JSON-LD first, then shop-specific
selectors. As a last resort it picks the largest price-looking text on the
page that isn't struck through.

## Legacy

The Next.js + MongoDB + Puppeteer app at the repo root is the original
Carousell-only "Caroubuy" prototype. The extension doesn't use it. It may
come back later as an optional sync / price-alert backend.
