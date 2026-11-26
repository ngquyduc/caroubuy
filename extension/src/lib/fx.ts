/** Units of each currency per 1 SGD. */
export interface Rates {
  rates: Record<string, number>;
  fetchedAt: number;
  live: boolean;
}

// Rough values used until the first successful fetch, and for currencies the
// ECB feed doesn't publish (TWD, VND).
export const FALLBACK_RATES: Record<string, number> = {
  SGD: 1,
  CNY: 5.5,
  MYR: 3.3,
  PHP: 44,
  THB: 25,
  IDR: 12500,
  VND: 19500,
  TWD: 24,
  HKD: 6,
  USD: 0.77,
};

const ENDPOINTS = [
  "https://api.frankfurter.dev/v1/latest?base=SGD",
  "https://api.frankfurter.app/latest?from=SGD",
];

export async function fetchRates(fetchFn: typeof fetch = fetch): Promise<Rates | null> {
  for (const endpoint of ENDPOINTS) {
    try {
      const res = await fetchFn(endpoint);
      if (!res.ok) continue;
      const body = (await res.json()) as { rates?: Record<string, number> };
      if (!body.rates) continue;
      return {
        rates: { ...FALLBACK_RATES, ...body.rates, SGD: 1 },
        fetchedAt: Date.now(),
        live: true,
      };
    } catch {
      // try the next endpoint
    }
  }
  return null;
}

export function toSGD(amount: number, currency: string, rates: Rates): number | null {
  const rate = rates.rates[currency];
  return rate ? amount / rate : null;
}
