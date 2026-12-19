import {
  calculateItemizedSplits,
  calculateSplits,
  validatePayers,
  type CalculatedSplit,
  type ExpenseItemInput,
  type PayerInput,
  type SplitMethodType,
  type SplitParticipantInput,
} from "@/lib/finance/engine";
import {
  computeFxRateMicros,
  convertCalculatedSplitsToBase,
  convertMinorWithFxRate,
} from "@/lib/fx";

export interface NormalizedExpensePayload {
  amountMinor: number;
  originalAmountMinor: number | null;
  originalCurrency: string | null;
  fxRateMicros: number | null;
  validatedPayers: PayerInput[];
  calculatedSplits: CalculatedSplit[];
}

export function resolveExpenseMoneyAndSplits({
  tripCurrency,
  amountMinor,
  currency,
  originalAmountMinor,
  originalCurrency,
  fxRateMicros,
  splitMethod,
  payers,
  participants,
  items,
  taxMinor = 0,
  discountMinor = 0,
}: {
  tripCurrency: string;
  amountMinor: number;
  currency?: string;
  originalAmountMinor?: number | null;
  originalCurrency?: string | null;
  fxRateMicros?: number | null;
  splitMethod: SplitMethodType;
  payers: PayerInput[];
  participants: SplitParticipantInput[];
  items?: ExpenseItemInput[];
  taxMinor?: number;
  discountMinor?: number;
}): NormalizedExpensePayload {
  const inputCurrency = (originalCurrency ?? currency ?? tripCurrency)
    .trim()
    .toUpperCase();

  const isForeign = inputCurrency !== tripCurrency.toUpperCase();

  if (!isForeign) {
    const validatedPayers = validatePayers(amountMinor, payers);
    const calculatedSplits = calculateSplits({
      totalAmountMinor: amountMinor,
      splitMethod,
      participants,
      items,
      taxMinor,
      discountMinor,
    });
    return {
      amountMinor,
      originalAmountMinor: null,
      originalCurrency: null,
      fxRateMicros: null,
      validatedPayers,
      calculatedSplits,
    };
  }

  // Foreign currency expense: convert into tripCurrency while preserving exact integer math.
  const foreignTotal = originalAmountMinor ?? 0;
  if (!Number.isSafeInteger(foreignTotal) || foreignTotal <= 0) {
    throw new Error(
      `Enter a valid positive amount in ${inputCurrency}`
    );
  }

  let resolvedRateMicros = fxRateMicros ?? null;
  let resolvedBaseMinor = amountMinor;

  if (resolvedRateMicros && resolvedRateMicros > 0) {
    if (!Number.isSafeInteger(resolvedBaseMinor) || resolvedBaseMinor <= 0) {
      resolvedBaseMinor = convertMinorWithFxRate(foreignTotal, resolvedRateMicros);
    }
  } else if (Number.isSafeInteger(resolvedBaseMinor) && resolvedBaseMinor > 0) {
    resolvedRateMicros = computeFxRateMicros(foreignTotal, resolvedBaseMinor);
  } else {
    throw new Error("Provide an exchange rate or converted amount");
  }

  const validatedPayers = validatePayers(resolvedBaseMinor, payers);

  let calculatedSplits: CalculatedSplit[];
  if (splitMethod === "ITEMIZED") {
    // Line items & tax/discount are entered in the foreign currency, then scaled to tripCurrency.
    const foreignSplits = calculateItemizedSplits({
      totalAmountMinor: foreignTotal,
      items: items ?? [],
      taxMinor,
      discountMinor,
    });
    calculatedSplits = convertCalculatedSplitsToBase(
      resolvedBaseMinor,
      foreignSplits
    );
  } else {
    calculatedSplits = calculateSplits({
      totalAmountMinor: resolvedBaseMinor,
      splitMethod,
      participants,
    });
  }

  return {
    amountMinor: resolvedBaseMinor,
    originalAmountMinor: foreignTotal,
    originalCurrency: inputCurrency,
    fxRateMicros: resolvedRateMicros,
    validatedPayers,
    calculatedSplits,
  };
}
