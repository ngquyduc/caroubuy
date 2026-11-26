import type { SiteAdapter } from "../types";
import {
  absoluteUrl,
  cleanTitle,
  findProminentPrice,
  meta,
  textOf,
} from "../lib/extract";
import { parsePrice } from "../lib/price";

// Taobao/Tmall use hashed CSS-module class names (Price--priceText--2nLbVda),
// so match on the stable prefix.
const PRICE = [
  '[class*="Price--priceText"]',
  '[class*="highlightPrice"] [class*="priceText"]',
  ".tb-rmb-num",
  ".tm-price",
];
const ORIGINAL_PRICE = ['[class*="Price--originPrice"] [class*="priceText"]', "#J_StrPrice del"];
const TITLE = [
  '[class*="ItemHeader--mainTitle"]',
  '[class*="MainTitle--"]',
  ".tb-main-title",
  ".tb-detail-hd h1",
];
const IMAGE = ['[class*="PicGallery--mainPic"]', "#J_ImgBooth"];
const SHOP = ['[class*="ShopHeader--title"]', ".tb-shop-name", ".slogo-shopname"];

export const taobao: SiteAdapter = {
  id: "taobao",
  name: "Taobao",

  matches: (host) =>
    /^(item|world)\.taobao\.com$|^(chaoshi\.)?detail\.tmall\.(com|hk)$/.test(host),

  // item.htm?id=<itemId>
  productId(url) {
    const id = url.searchParams.get("id");
    return id && /^\d+$/.test(id) ? id : null;
  },

  canonicalUrl(url, id) {
    return `${url.origin}${url.pathname}?id=${id}`;
  },

  extract(doc) {
    const title =
      textOf(doc, TITLE) ??
      cleanTitle(doc.title, /\s*[-–]\s*(淘宝网|tmall\.com天猫|天猫.*)$/);
    const priceText = textOf(doc, PRICE);
    const found =
      (priceText && parsePrice(priceText, "CNY")) || findProminentPrice(doc, "CNY");
    if (!title || !found) return null;

    const was = textOf(doc, ORIGINAL_PRICE);
    const img = doc.querySelector<HTMLImageElement>(IMAGE.join(","));

    return {
      title,
      ...found,
      originalPrice: was ? parsePrice(was, "CNY")?.price : undefined,
      image: absoluteUrl(img?.getAttribute("src")) ?? absoluteUrl(meta(doc, "og:image")),
      seller: textOf(doc, SHOP),
    };
  },
};
