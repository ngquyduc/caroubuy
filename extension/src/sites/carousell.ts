import type { SiteAdapter } from "../types";
import {
  findProminentPrice,
  ldMatchesPage,
  meta,
  readJsonLdProduct,
  textOf,
} from "../lib/extract";
import { hostCurrency, parsePrice } from "../lib/price";

/** Carousell renders listing details as label/value pairs: <p>Condition</p><div>…</div>. */
function labelledValue(doc: Document, label: string): string | undefined {
  for (const p of Array.from(doc.querySelectorAll("p"))) {
    if (p.textContent?.trim() === label) {
      const value = p.nextElementSibling?.textContent?.trim();
      if (value) return value;
    }
  }
  return undefined;
}

export const carousell: SiteAdapter = {
  id: "carousell",
  name: "Carousell",

  matches: (host) =>
    /(^|\.)carousell\.(sg|com\.my|ph|com\.hk|com\.tw|co\.id)$/.test(host),

  // /p/some-listing-title-1234567890/
  productId(url) {
    return url.pathname.match(/^\/p\/(?:.*-)?(\d+)\/?$/)?.[1] ?? null;
  },

  canonicalUrl(url, id) {
    return `${url.origin}/p/${id}/`;
  },

  extract(doc, url) {
    const fallback = hostCurrency(url.hostname);
    let ld = readJsonLdProduct(doc);
    if (ld && !ldMatchesPage(ld, doc)) ld = null;

    const title = ld?.name ?? textOf(doc, ["h1"]) ?? meta(doc, "og:title");
    const found =
      ld?.price !== undefined
        ? { price: ld.price, currency: ld.currency ?? fallback ?? "SGD" }
        : findProminentPrice(doc, fallback);
    if (!title || !found) return null;

    const was = textOf(doc, ["#FieldSetField-Container-field_price s"]);
    const originalPrice = was ? parsePrice(was, found.currency)?.price : undefined;

    return {
      title,
      ...found,
      originalPrice,
      image: ld?.image ?? meta(doc, "og:image"),
      seller: ld?.seller,
      condition: labelledValue(doc, "Condition") ?? ld?.condition,
    };
  },
};
