// Order matters: "US$" and "NT$" contain "S$"/"T$", so they are checked first.
const CURRENCY_MARKERS: Array<[RegExp, string]> = [
  [/US\$|\bUSD\b/i, "USD"],
  [/NT\$|\bTWD\b/i, "TWD"],
  [/HK\$|\bHKD\b/i, "HKD"],
  [/S\$|\bSGD\b/i, "SGD"],
  [/\bRM|\bMYR\b/, "MYR"],
  [/₱|\bPHP\b/, "PHP"],
  [/฿|\bTHB\b/, "THB"],
  [/\bRp|\bIDR\b/, "IDR"],
  [/₫|\bVND\b/, "VND"],
  [/[¥￥元]|\bCNY\b|\bRMB\b/, "CNY"],
];

/** Currencies written with "." as the thousands separator (Rp1.234.000). */
const DOT_THOUSANDS = new Set(["IDR", "VND"]);

export function detectCurrency(text: string): string | undefined {
  for (const [re, currency] of CURRENCY_MARKERS) {
    if (re.test(text)) return currency;
  }
  return undefined;
}

/**
 * Parse a displayed price such as "S$1,299.00", "RM 45", "¥68-98" or
 * "$10.00 - $20.00". Ranges resolve to their lower bound. A bare "$" uses
 * the fallback currency (the site's local one).
 */
export function parsePrice(
  text: string,
  fallbackCurrency?: string
): { price: number; currency: string } | null {
  const currency = detectCurrency(text) ?? fallbackCurrency;
  if (!currency) return null;
  const match = text.match(/\d[\d.,]*/);
  if (!match) return null;
  const raw = match[0].replace(/[.,]$/, "");
  const value = DOT_THOUSANDS.has(currency)
    ? Number(raw.replace(/[.,]/g, ""))
    : Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return { price: value, currency };
}

const HOST_CURRENCY: Array<[RegExp, string]> = [
  [/\.sg$/, "SGD"],
  [/\.(com\.)?my$/, "MYR"],
  [/\.(com\.)?ph$/, "PHP"],
  [/\.(co\.)?th$/, "THB"],
  [/\.(co\.)?id$/, "IDR"],
  [/\.vn$/, "VND"],
  [/\.(com\.)?tw$/, "TWD"],
  [/\.(com\.)?hk$/, "HKD"],
];

export function hostCurrency(hostname: string): string | undefined {
  for (const [re, currency] of HOST_CURRENCY) {
    if (re.test(hostname)) return currency;
  }
  return undefined;
}
