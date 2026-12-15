import type { TripWithLedger } from "@/lib/services/trip-ledger";

type TripExpense = TripWithLedger["expenses"][number];

export interface PairHisab {
  /** Expenses where one of the two paid for the other, oldest first */
  items: {
    expense: TripExpense;
    /** Part of the first person's share that the second person paid */
    aOwesMinor: number;
    /** Part of the second person's share that the first person paid */
    bOwesMinor: number;
  }[];
  aOwesMinor: number;
  bOwesMinor: number;
  /** Payments between the two that still count, oldest first */
  payments: TripWithLedger["settlements"];
  aPaidBackMinor: number;
  bPaidBackMinor: number;
  /** What is left between the two alone. Above zero: the first person owes the second. */
  directMinor: number;
  /** The payment between the two that the trip's settle-up plan asks for */
  planned: { fromUserId: string; toUserId: string; amountMinor: number } | null;
}

/**
 * Who covered whose share of one expense, in proportion to what each payer put
 * in: `result.get(debtorId).get(payerId)`. Every share and every payer's amount
 * is used up exactly, so no paisa is lost to rounding.
 */
export function coverShares(
  splits: { userId: string; amountOwedMinor: number }[],
  payers: { userId: string; amountPaidMinor: number }[],
): Map<string, Map<string, number>> {
  const byId = (x: { userId: string }, y: { userId: string }) =>
    x.userId.localeCompare(y.userId);
  const total = payers.reduce((sum, p) => sum + p.amountPaidMinor, 0);
  const unused = [...payers]
    .sort(byId)
    .map((p) => ({ ...p, leftMinor: p.amountPaidMinor }));

  // Whole paise first
  const rows = [...splits].sort(byId).map((split) => {
    const covered = new Map<string, number>();
    let leftMinor = split.amountOwedMinor;
    for (const payer of unused) {
      // The product of two amounts can pass the largest safe integer
      const part = Number(
        (BigInt(split.amountOwedMinor) * BigInt(payer.amountPaidMinor)) /
          BigInt(total),
      );
      covered.set(payer.userId, part);
      payer.leftMinor -= part;
      leftMinor -= part;
    }
    return { userId: split.userId, covered, leftMinor };
  });

  // Then the few paise that rounding down left over
  for (const row of rows) {
    for (const payer of unused) {
      const part = Math.min(row.leftMinor, payer.leftMinor);
      row.covered.set(payer.userId, row.covered.get(payer.userId)! + part);
      row.leftMinor -= part;
      payer.leftMinor -= part;
    }
  }
  return new Map(rows.map((r) => [r.userId, r.covered]));
}

/** Everything that happened between two people on a trip. */
export function buildPairHisab(
  { ledger, expenses, settlements }: TripWithLedger,
  aId: string,
  bId: string,
): PairHisab {
  const items = oldestFirst(expenses)
    .map((expense) => {
      const covered = coverShares(expense.splits, expense.payers);
      return {
        expense,
        aOwesMinor: covered.get(aId)?.get(bId) ?? 0,
        bOwesMinor: covered.get(bId)?.get(aId) ?? 0,
      };
    })
    .filter((i) => i.aOwesMinor > 0 || i.bOwesMinor > 0);

  const isBetween = (t: { fromUserId: string; toUserId: string }) =>
    (t.fromUserId === aId && t.toUserId === bId) ||
    (t.fromUserId === bId && t.toUserId === aId);

  const payments = settlements
    .filter((s) => s.status === "COMPLETED" && isBetween(s))
    .sort(
      (x, y) =>
        new Date(x.settledAt).getTime() - new Date(y.settledAt).getTime(),
    );
  const paidBy = (userId: string) =>
    payments
      .filter((p) => p.fromUserId === userId)
      .reduce((sum, p) => sum + p.amountMinor, 0);

  const aOwesMinor = items.reduce((sum, i) => sum + i.aOwesMinor, 0);
  const bOwesMinor = items.reduce((sum, i) => sum + i.bOwesMinor, 0);
  const aPaidBackMinor = paidBy(aId);
  const bPaidBackMinor = paidBy(bId);

  return {
    items,
    aOwesMinor,
    bOwesMinor,
    payments,
    aPaidBackMinor,
    bPaidBackMinor,
    directMinor: aOwesMinor - bOwesMinor - aPaidBackMinor + bPaidBackMinor,
    planned: ledger.suggestedTransfers.find(isBetween) ?? null,
  };
}

/** The app lists newest first; a printed record reads better from the start. */
export function oldestFirst(expenses: TripExpense[]): TripExpense[] {
  return [...expenses].sort(
    (a, b) =>
      new Date(a.expenseDate).getTime() - new Date(b.expenseDate).getTime() ||
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}
