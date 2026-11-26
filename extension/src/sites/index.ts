import type { SiteAdapter, SiteId } from "../types";
import { carousell } from "./carousell";
import { lazada } from "./lazada";
import { shopee } from "./shopee";
import { taobao } from "./taobao";

export const SITES: SiteAdapter[] = [shopee, lazada, carousell, taobao];

export function siteFor(hostname: string): SiteAdapter | undefined {
  return SITES.find((s) => s.matches(hostname));
}

export function siteName(id: SiteId): string {
  return SITES.find((s) => s.id === id)?.name ?? id;
}
