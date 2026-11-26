import type { SiteAdapter } from "../types";
import {
  cleanTitle,
  findProminentPrice,
  ldMatchesPage,
  meta,
  readJsonLdProduct,
  textOf,
} from "../lib/extract";
import { hostCurrency, parsePrice } from "../lib/price";

export const lazada: SiteAdapter = {
  id: "lazada",
  name: "Lazada",

  matches: (host) => /(^|\.)lazada\.(sg|com\.my|com\.ph|co\.th|co\.id|vn)$/.test(host),

  // /products/some-name-i<itemId>-s<skuId>.html
  productId(url) {
    return url.pathname.match(/-i(\d+)(?:-s\d+)?\.html/)?.[1] ?? null;
  },

  canonicalUrl(url) {
    return `${url.origin}${url.pathname}`;
  },

  extract(doc, url) {
    const fallback = hostCurrency(url.hostname);
    let ld = readJsonLdProduct(doc);
    if (ld && !ldMatchesPage(ld, doc)) ld = null;

    const title =
      textOf(doc, [".pdp-mod-product-badge-title", ".pdp-product-title h1"]) ??
      ld?.name ??
      meta(doc, "og:title") ??
      cleanTitle(doc.title, /\s*\|\s*Lazada.*$/i);

    // The on-page price follows the selected variant; JSON-LD may be a range.
    const domPrice = textOf(doc, [".pdp-price_type_normal", ".pdp-product-price .pdp-price"]);
    const found =
      (domPrice && parsePrice(domPrice, fallback)) ||
      (ld?.price !== undefined
        ? { price: ld.price, currency: ld.currency ?? fallback ?? "SGD" }
        : findProminentPrice(doc, fallback));
    if (!title || !found) return null;

    const was = textOf(doc, [".pdp-price_type_deleted"]);
    const originalPrice = was ? parsePrice(was, found.currency)?.price : undefined;

    return {
      title,
      ...found,
      originalPrice,
      image: ld?.image ?? meta(doc, "og:image"),
      seller: textOf(doc, [".seller-name__detail-name", ".seller-name a"]) ?? ld?.seller,
    };
  },
};
