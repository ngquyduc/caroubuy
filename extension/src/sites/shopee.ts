import type { SiteAdapter } from "../types";
import {
  cleanTitle,
  findProminentPrice,
  findStruckPrice,
  ldMatchesPage,
  meta,
  readJsonLdProduct,
} from "../lib/extract";
import { hostCurrency } from "../lib/price";

export const shopee: SiteAdapter = {
  id: "shopee",
  name: "Shopee",

  matches: (host) => /(^|\.)shopee\.(sg|com\.my|ph|co\.th|co\.id|vn|tw)$/.test(host),

  // /Some-Product-Name-i.<shopId>.<itemId>  or  /product/<shopId>/<itemId>
  productId(url) {
    const m =
      url.pathname.match(/-i\.(\d+)\.(\d+)/) ??
      url.pathname.match(/\/product\/(\d+)\/(\d+)/);
    return m ? `${m[1]}.${m[2]}` : null;
  },

  canonicalUrl(url, id) {
    const [shopId, itemId] = id.split(".");
    return `${url.origin}/product/${shopId}/${itemId}`;
  },

  extract(doc, url) {
    const fallback = hostCurrency(url.hostname);
    let ld = readJsonLdProduct(doc);
    if (ld && !ldMatchesPage(ld, doc)) ld = null;

    const title =
      ld?.name ??
      meta(doc, "og:title") ??
      cleanTitle(doc.title, /\s*\|\s*Shopee.*$/i);
    const found =
      ld?.price !== undefined
        ? { price: ld.price, currency: ld.currency ?? fallback ?? "SGD" }
        : findProminentPrice(doc, fallback);
    if (!title || !found) return null;
    const was = findStruckPrice(doc, found.currency)?.price;

    return {
      title,
      ...found,
      originalPrice: was !== undefined && was > found.price ? was : undefined,
      image: ld?.image ?? meta(doc, "og:image"),
      seller: ld?.seller,
      condition: ld?.condition,
    };
  },
};
