import { describe, expect, it } from "vitest";
import { hostCurrency, parsePrice } from "../src/lib/price";

describe("parsePrice", () => {
  it.each([
    ["S$1,299.00", undefined, 1299, "SGD"],
    ["$12.90", "SGD", 12.9, "SGD"],
    ["$10.00 - $20.00", "SGD", 10, "SGD"],
    ["RM 45", undefined, 45, "MYR"],
    ["¥68-98", undefined, 68, "CNY"],
    ["68", "CNY", 68, "CNY"],
    ["Rp1.234.500", undefined, 1234500, "IDR"],
    ["₫250.000", undefined, 250000, "VND"],
    ["US$9.99", undefined, 9.99, "USD"],
    ["NT$1,200", undefined, 1200, "TWD"],
    ["₱1,499.00", undefined, 1499, "PHP"],
  ])("%s → %d %s", (text, fallback, price, currency) => {
    expect(parsePrice(text, fallback)).toEqual({ price, currency });
  });

  it("needs a currency", () => {
    expect(parsePrice("12.90")).toBeNull();
  });

  it("rejects non-prices", () => {
    expect(parsePrice("S$")).toBeNull();
    expect(parsePrice("S$0")).toBeNull();
  });
});

describe("hostCurrency", () => {
  it.each([
    ["shopee.sg", "SGD"],
    ["www.lazada.com.my", "MYR"],
    ["shopee.co.id", "IDR"],
    ["www.carousell.com.hk", "HKD"],
    ["shopee.tw", "TWD"],
  ])("%s → %s", (host, currency) => {
    expect(hostCurrency(host)).toBe(currency);
  });
});
