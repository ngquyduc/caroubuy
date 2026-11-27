import { parsePrice } from "./price";

export interface LdProduct {
  name?: string;
  image?: string;
  price?: number;
  currency?: string;
  seller?: string;
  condition?: string;
}

type Json = Record<string, any>;

function flatten(node: unknown, out: Json[]) {
  if (Array.isArray(node)) {
    node.forEach((n) => flatten(n, out));
  } else if (node && typeof node === "object") {
    out.push(node as Json);
    const graph = (node as Json)["@graph"];
    if (graph) flatten(graph, out);
  }
}

function isProduct(node: Json): boolean {
  const type = node["@type"];
  return type === "Product" || (Array.isArray(type) && type.includes("Product"));
}

function firstString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return firstString(value[0]);
  if (value && typeof value === "object") {
    const v = value as Json;
    return firstString(v.url ?? v.contentUrl ?? v.name);
  }
  return undefined;
}

/** Reads the schema.org Product most shops embed for search engines. */
export function readJsonLdProduct(doc: Document): LdProduct | null {
  const nodes: Json[] = [];
  doc
    .querySelectorAll('script[type="application/ld+json"]')
    .forEach((script) => {
      try {
        flatten(JSON.parse(script.textContent ?? ""), nodes);
      } catch {
        // Malformed blocks are common; skip them.
      }
    });
  const product = nodes.find(isProduct);
  if (!product) return null;

  const offers: Json[] = Array.isArray(product.offers)
    ? product.offers
    : product.offers
      ? [product.offers]
      : [];
  let price: number | undefined;
  let currency: string | undefined;
  let seller: string | undefined;
  let condition: string | undefined;
  for (const offer of offers) {
    const value = Number(
      offer.price ?? offer.lowPrice ?? offer.priceSpecification?.price
    );
    if (Number.isFinite(value) && value > 0 && (price === undefined || value < price)) {
      price = value;
      currency = offer.priceCurrency ?? currency;
    }
    seller ??= firstString(offer.seller?.name ?? offer.seller);
    if (!condition && typeof offer.itemCondition === "string") {
      condition = offer.itemCondition
        .replace(/^https?:\/\/schema\.org\//, "")
        .replace(/Condition$/, "");
    }
  }

  return {
    name: firstString(product.name)?.trim(),
    image: firstString(product.image),
    price,
    currency,
    seller,
    condition,
  };
}

const normalize = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Single-page shops can leave the previous product's JSON-LD in the DOM after
 * client-side navigation. Only trust it when its name matches the page title.
 */
export function ldMatchesPage(ld: LdProduct, doc: Document): boolean {
  if (!ld.name) return false;
  const name = normalize(ld.name).slice(0, 15);
  const page = normalize(doc.title) + normalize(meta(doc, "og:title") ?? "");
  return name.length > 0 && page.includes(name);
}

export function meta(doc: Document, property: string): string | undefined {
  const el = doc.querySelector(
    `meta[property="${property}"], meta[name="${property}"]`
  );
  return el?.getAttribute("content")?.trim() || undefined;
}

export function textOf(root: ParentNode, selectors: string[]): string | undefined {
  for (const selector of selectors) {
    const text = root.querySelector(selector)?.textContent?.trim();
    if (text) return text;
  }
  return undefined;
}

export function absoluteUrl(src: string | undefined | null): string | undefined {
  if (!src) return undefined;
  if (src.startsWith("//")) return `https:${src}`;
  return src;
}

export function cleanTitle(title: string, suffix: RegExp): string | undefined {
  return title.replace(suffix, "").trim() || undefined;
}

const PRICE_START = /^(S\$|US\$|NT\$|HK\$|\$|RM|Rp|₱|฿|₫|¥|￥)\s?\d/;

function scanPrices(
  doc: Document,
  struck: boolean,
  fallbackCurrency?: string
): { price: number; currency: string } | null {
  const view = doc.defaultView;
  const elements = doc.body?.querySelectorAll("span, div, p, strong, b, ins, s, del, h2, h3") ?? [];
  let best: { price: number; currency: string; size: number } | null = null;
  let scanned = 0;
  for (const el of Array.from(elements)) {
    if (++scanned > 5000) break;
    if (el.childElementCount > 2) continue;
    const text = el.textContent?.trim() ?? "";
    if (text.length === 0 || text.length > 32 || !PRICE_START.test(text)) continue;
    const style = view?.getComputedStyle(el);
    const isStruck =
      !!el.closest("s, del, strike") || !!style?.textDecorationLine?.includes("line-through");
    if (isStruck !== struck) continue;
    const parsed = parsePrice(text, fallbackCurrency);
    if (!parsed) continue;
    const size = parseFloat(style?.fontSize ?? "") || 0;
    if (!best || size > best.size) best = { ...parsed, size };
  }
  return best && { price: best.price, currency: best.currency };
}

/**
 * Fallback when a shop has no structured data: the largest price-looking text
 * on the page that isn't struck through is almost always the selling price.
 */
export function findProminentPrice(doc: Document, fallbackCurrency?: string) {
  return scanPrices(doc, false, fallbackCurrency);
}

/** The largest struck-through price, i.e. the "was" price next to the selling price. */
export function findStruckPrice(doc: Document, fallbackCurrency?: string) {
  return scanPrices(doc, true, fallbackCurrency);
}
