const SYMBOLS: Record<string, string> = {
  SGD: "S$",
  CNY: "¥",
  MYR: "RM",
  PHP: "₱",
  THB: "฿",
  IDR: "Rp",
  VND: "₫",
  TWD: "NT$",
  HKD: "HK$",
  USD: "US$",
};

const WHOLE_UNITS = new Set(["IDR", "VND"]);

export function money(amount: number, currency: string): string {
  const digits = WHOLE_UNITS.has(currency) || amount >= 10_000 ? 0 : 2;
  const number = amount.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${SYMBOLS[currency] ?? `${currency} `}${number}`;
}

export function shortDate(t: number): string {
  return new Date(t).toLocaleDateString("en-SG", { day: "numeric", month: "short" });
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
