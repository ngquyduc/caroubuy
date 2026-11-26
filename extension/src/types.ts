export type SiteId = "shopee" | "lazada" | "carousell" | "taobao";

/** What a site reader pulls off a product page. */
export interface PageData {
  title: string;
  price: number;
  currency: string;
  /** The struck-through "was" price the site shows, if any. */
  originalPrice?: number;
  image?: string;
  seller?: string;
  condition?: string;
}

export interface Snapshot extends PageData {
  site: SiteId;
  productId: string;
  url: string;
}

export interface PricePoint {
  /** epoch ms */
  t: number;
  price: number;
}

export interface TrackedProduct {
  key: string;
  site: SiteId;
  productId: string;
  url: string;
  title: string;
  currency: string;
  image?: string;
  seller?: string;
  condition?: string;
  originalPrice?: number;
  history: PricePoint[];
  firstSeen: number;
  lastSeen: number;
  watched: boolean;
  watchedAt?: number;
  watchedPrice?: number;
}

export interface SiteAdapter {
  id: SiteId;
  name: string;
  matches(hostname: string): boolean;
  /** Stable id for the product in this URL, or null if it isn't a product page. */
  productId(url: URL): string | null;
  canonicalUrl(url: URL, productId: string): string;
  extract(doc: Document, url: URL): PageData | null;
}

export type Message =
  | { type: "observe"; snapshot: Snapshot }
  | { type: "setWatch"; key: string; watched: boolean }
  | { type: "remove"; key: string }
  | { type: "rates" };

export const productKey = (site: SiteId, productId: string) =>
  `${site}:${productId}`;
