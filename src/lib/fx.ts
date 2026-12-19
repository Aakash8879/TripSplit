import { allocateByWeights, type CalculatedSplit } from "@/lib/finance/engine";

export const SUPPORTED_CURRENCIES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "THB",
  "AED",
  "SGD",
  "JPY",
  "AUD",
  "CAD",
  "MYR",
  "VND",
  "IDR",
] as const;

export const FX_SCALE = 1_000_000;

/**
 * Converts an integer minor-unit amount in a foreign currency into the trip's base
 * currency using an integer FX rate scaled by 1,000,000 (fxRateMicros).
 */
export function convertMinorWithFxRate(
  originalAmountMinor: number,
  fxRateMicros: number
): number {
  if (!Number.isSafeInteger(originalAmountMinor) || originalAmountMinor <= 0) {
    throw new Error("Original amount must be a positive integer");
  }
  if (!Number.isSafeInteger(fxRateMicros) || fxRateMicros <= 0) {
    throw new Error("Exchange rate must be positive");
  }
  const numerator = BigInt(originalAmountMinor) * BigInt(fxRateMicros);
  const half = BigInt(FX_SCALE / 2);
  const converted = Number((numerator + half) / BigInt(FX_SCALE));
  if (!Number.isSafeInteger(converted) || converted <= 0) {
    throw new Error("Converted amount is out of safe range");
  }
  return converted;
}

/**
 * Computes `fxRateMicros` (scaled by 1,000,000) from original and converted minor amounts.
 */
export function computeFxRateMicros(
  originalAmountMinor: number,
  convertedAmountMinor: number
): number {
  if (!Number.isSafeInteger(originalAmountMinor) || originalAmountMinor <= 0) {
    throw new Error("Original amount must be positive");
  }
  if (!Number.isSafeInteger(convertedAmountMinor) || convertedAmountMinor <= 0) {
    throw new Error("Converted amount must be positive");
  }
  const numerator = BigInt(convertedAmountMinor) * BigInt(FX_SCALE);
  const half = BigInt(Math.floor(originalAmountMinor / 2));
  const rate = Number((numerator + half) / BigInt(originalAmountMinor));
  return Math.max(1, rate);
}

/**
 * Formats fxRateMicros into a concise human-readable multiplier (e.g. 85.5, 2.4631).
 */
export function formatFxRate(fxRateMicros: number): string {
  const rate = fxRateMicros / FX_SCALE;
  if (rate >= 10) return rate.toFixed(2).replace(/\.?0+$/, "");
  if (rate >= 1) return rate.toFixed(3).replace(/\.?0+$/, "");
  return rate.toFixed(4).replace(/\.?0+$/, "");
}

/**
 * Re-scales already-calculated splits from `originalAmountMinor` into `convertedTotalMinor`
 * using Hamilton largest-remainder rounding so `sum(splits) === convertedTotalMinor`.
 */
export function convertCalculatedSplitsToBase(
  convertedTotalMinor: number,
  originalSplits: CalculatedSplit[]
): CalculatedSplit[] {
  const allocated = allocateByWeights(
    convertedTotalMinor,
    originalSplits.map((s) => ({
      userId: s.userId,
      weight: s.amountOwedMinor,
    }))
  );
  return originalSplits.map((s) => ({
    ...s,
    amountOwedMinor: allocated.get(s.userId) ?? 0,
  }));
}
