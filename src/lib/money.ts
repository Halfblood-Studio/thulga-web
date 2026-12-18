// Tüm tutarlar tam sayıdır: USD cent ve TRY kuruş. Kur 4 ondalıklı metin olarak saklanır ("51.3241").

const usd = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "USD" });
const tryFmt = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export const formatUsd = (cents: number) => usd.format(cents / 100);
export const formatTry = (kurus: number) => tryFmt.format(kurus / 100);
export const formatPercent = (bp: number) => `%${(bp / 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
export const formatRate = (rate: string) =>
  Number(rate).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export function usdCentsToTryKurus(cents: number, rate: string): number {
  const rateE4 = Math.round(Number(rate) * 10_000);
  return Math.round((cents * rateE4) / 10_000);
}

// "34,50", "34.50", "1.234,50" → 3450 / 123450. Geçersizse null.
export function parseAmount(input: string): number | null {
  let s = input.trim().replace(/\s/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

// "51,3241" → "51.3241". Geçersizse null.
export function parseRate(input: string): string | null {
  const s = input.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,4})?$/.test(s) || Number(s) <= 0) return null;
  return Number(s).toFixed(4);
}

export type DiscountTier = { minTotalTryKurus: number; percentBp: number };

export type Totals = {
  subtotalUsdCents: number;
  subtotalTryKurus: number;
  discountBp: number;
  discountUsdCents: number;
  totalUsdCents: number;
  totalTryKurus: number;
  // Bir sonraki iskonto basamağı ve ona ulaşmak için gereken TL tutar
  nextTier: (DiscountTier & { remainingTryKurus: number }) | null;
};

export function computeTotals(
  lines: { quantity: number; unitPriceUsdCents: number }[],
  rate: string,
  tiers: DiscountTier[],
): Totals {
  const subtotalUsdCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceUsdCents, 0);
  const subtotalTryKurus = usdCentsToTryKurus(subtotalUsdCents, rate);
  const sorted = [...tiers].sort((a, b) => a.minTotalTryKurus - b.minTotalTryKurus);
  const reached = sorted.filter((t) => subtotalTryKurus >= t.minTotalTryKurus).at(-1);
  const next = sorted.find((t) => subtotalTryKurus < t.minTotalTryKurus);
  const discountBp = reached?.percentBp ?? 0;
  const discountUsdCents = Math.round((subtotalUsdCents * discountBp) / 10_000);
  const totalUsdCents = subtotalUsdCents - discountUsdCents;
  return {
    subtotalUsdCents,
    subtotalTryKurus,
    discountBp,
    discountUsdCents,
    totalUsdCents,
    totalTryKurus: usdCentsToTryKurus(totalUsdCents, rate),
    nextTier: next ? { ...next, remainingTryKurus: next.minTotalTryKurus - subtotalTryKurus } : null,
  };
}

export const orderNumber = (id: number, createdAt: Date) =>
  `TH-${createdAt.getFullYear()}-${String(id).padStart(5, "0")}`;
