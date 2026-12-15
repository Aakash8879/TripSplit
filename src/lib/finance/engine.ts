export type SplitMethodType = "EQUAL" | "EXACT" | "PERCENTAGE" | "UNEQUAL";

export interface PayerInput {
  userId: string;
  amountPaidMinor: number;
}

export interface SplitParticipantInput {
  userId: string;
  /** Required for EXACT and UNEQUAL */
  amountOwedMinor?: number;
  /** Required for PERCENTAGE in basis points (10000 = 100.00%) */
  percentageBps?: number;
}

export interface CalculatedSplit {
  userId: string;
  amountOwedMinor: number;
  percentageBps: number | null;
}

export interface CalculateSplitsInput {
  totalAmountMinor: number;
  splitMethod: SplitMethodType;
  participants: SplitParticipantInput[];
}

function assertSafePositiveInt(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer in minor units`);
  }
}

function assertSafeNonNegativeInt(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer in minor units`);
  }
}

/**
 * Validates that payers are unique, positive integers, and sum to totalAmountMinor.
 */
export function validatePayers(
  totalAmountMinor: number,
  payers: PayerInput[]
): PayerInput[] {
  assertSafePositiveInt(totalAmountMinor, "Expense total amount");

  if (!payers || payers.length === 0) {
    throw new Error("At least one payer is required");
  }

  const seen = new Set<string>();
  let sum = 0;

  for (const payer of payers) {
    if (!payer.userId) {
      throw new Error("Payer userId is required");
    }
    if (seen.has(payer.userId)) {
      throw new Error(`Duplicate payer: ${payer.userId}`);
    }
    seen.add(payer.userId);
    assertSafePositiveInt(payer.amountPaidMinor, `Payment for ${payer.userId}`);
    sum += payer.amountPaidMinor;
  }

  if (sum !== totalAmountMinor) {
    throw new Error(
      `Total paid (${sum}) does not equal expense amount (${totalAmountMinor})`
    );
  }

  return payers.map((p) => ({
    userId: p.userId,
    amountPaidMinor: p.amountPaidMinor,
  }));
}

/**
 * Computes exact integer minor-unit splits for EQUAL, EXACT, PERCENTAGE, or UNEQUAL.
 * Guarantees that the sum of all splits equals totalAmountMinor.
 */
export function calculateSplits(input: CalculateSplitsInput): CalculatedSplit[] {
  const { totalAmountMinor, splitMethod, participants } = input;
  assertSafePositiveInt(totalAmountMinor, "Expense total amount");

  if (!participants || participants.length === 0) {
    throw new Error("At least one participant is required");
  }

  const seen = new Set<string>();
  for (const p of participants) {
    if (!p.userId) {
      throw new Error("Participant userId is required");
    }
    if (seen.has(p.userId)) {
      throw new Error(`Duplicate participant: ${p.userId}`);
    }
    seen.add(p.userId);
  }

  if (splitMethod === "EQUAL") {
    const count = participants.length;
    const base = Math.floor(totalAmountMinor / count);
    const remainder = totalAmountMinor % count;

    // Sort deterministically by userId for remainder distribution
    const sortedIds = [...participants]
      .map((p) => p.userId)
      .sort((a, b) => a.localeCompare(b));

    const remainderSet = new Set(sortedIds.slice(0, remainder));

    return participants.map((p) => ({
      userId: p.userId,
      amountOwedMinor: base + (remainderSet.has(p.userId) ? 1 : 0),
      percentageBps: null,
    }));
  }

  if (splitMethod === "EXACT" || splitMethod === "UNEQUAL") {
    let sum = 0;
    const result: CalculatedSplit[] = participants.map((p) => {
      const amount = p.amountOwedMinor;
      if (amount === undefined) {
        throw new Error(`Missing exact split amount for ${p.userId}`);
      }
      assertSafeNonNegativeInt(amount, `Split amount for ${p.userId}`);
      sum += amount;
      return {
        userId: p.userId,
        amountOwedMinor: amount,
        percentageBps: null,
      };
    });

    if (sum !== totalAmountMinor) {
      throw new Error(
        `Sum of splits (${sum}) does not equal expense amount (${totalAmountMinor})`
      );
    }

    return result;
  }

  if (splitMethod === "PERCENTAGE") {
    let totalBps = 0;
    for (const p of participants) {
      const bps = p.percentageBps;
      if (bps === undefined) {
        throw new Error(`Missing percentageBps for ${p.userId}`);
      }
      assertSafeNonNegativeInt(bps, `Percentage for ${p.userId}`);
      totalBps += bps;
    }

    if (totalBps !== 10000) {
      throw new Error(
        `Percentages must sum to 100% (10000 bps), got ${totalBps} bps`
      );
    }

    // Largest remainder (Hamilton) method using BigInt-safe integer math
    const allocations = participants.map((p) => {
      const bps = p.percentageBps!;
      const numerator = totalAmountMinor * bps;
      const base = Math.floor(numerator / 10000);
      const remainderNumerator = numerator % 10000;
      return {
        userId: p.userId,
        bps,
        base,
        remainderNumerator,
      };
    });

    const allocatedSum = allocations.reduce((acc, a) => acc + a.base, 0);
    let leftover = totalAmountMinor - allocatedSum;

    const byLargestRemainder = [...allocations].sort((a, b) => {
      if (b.remainderNumerator !== a.remainderNumerator) {
        return b.remainderNumerator - a.remainderNumerator;
      }
      return a.userId.localeCompare(b.userId);
    });

    const extraUnits = new Map<string, number>();
    for (const item of byLargestRemainder) {
      if (leftover <= 0) break;
      extraUnits.set(item.userId, (extraUnits.get(item.userId) ?? 0) + 1);
      leftover -= 1;
    }

    return allocations.map((a) => ({
      userId: a.userId,
      amountOwedMinor: a.base + (extraUnits.get(a.userId) ?? 0),
      percentageBps: a.bps,
    }));
  }

  throw new Error(`Unsupported split method: ${splitMethod}`);
}

export interface LedgerMemberInput {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface LedgerExpenseInput {
  id: string;
  amountMinor: number;
  isDeleted: boolean;
  payers: { userId: string; amountPaidMinor: number }[];
  splits: { userId: string; amountOwedMinor: number }[];
}

export interface LedgerSettlementInput {
  id: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  status: "COMPLETED" | "REVERSED";
}

export interface MemberBalance {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  status: "ACTIVE" | "INACTIVE";
  totalPaidMinor: number;
  totalShareMinor: number;
  settlementsPaidMinor: number;
  settlementsReceivedMinor: number;
  /** Net before settlements: totalPaid - totalShare */
  rawNetMinor: number;
  /** Final net balance: > 0 means owed money, < 0 means owes money */
  netBalanceMinor: number;
}

export interface SuggestedTransfer {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

export interface TripLedgerResult {
  totalExpenditureMinor: number;
  balances: MemberBalance[];
  suggestedTransfers: SuggestedTransfer[];
}

/**
 * Computes member balances and minimal settlement transfers for a trip.
 * Invariant: sum(balances.netBalanceMinor) === 0.
 */
export function calculateTripLedger(
  members: LedgerMemberInput[],
  expenses: LedgerExpenseInput[],
  settlements: LedgerSettlementInput[]
): TripLedgerResult {
  const map = new Map<string, MemberBalance>();

  for (const m of members) {
    map.set(m.userId, {
      userId: m.userId,
      name: m.name,
      username: m.username,
      avatarUrl: m.avatarUrl,
      status: m.status,
      totalPaidMinor: 0,
      totalShareMinor: 0,
      settlementsPaidMinor: 0,
      settlementsReceivedMinor: 0,
      rawNetMinor: 0,
      netBalanceMinor: 0,
    });
  }

  const ensureEntry = (userId: string): MemberBalance => {
    let entry = map.get(userId);
    if (!entry) {
      entry = {
        userId,
        name: "Former Member",
        username: "",
        avatarUrl: null,
        status: "INACTIVE",
        totalPaidMinor: 0,
        totalShareMinor: 0,
        settlementsPaidMinor: 0,
        settlementsReceivedMinor: 0,
        rawNetMinor: 0,
        netBalanceMinor: 0,
      };
      map.set(userId, entry);
    }
    return entry;
  };

  let totalExpenditureMinor = 0;

  for (const expense of expenses) {
    if (expense.isDeleted) continue;
    totalExpenditureMinor += expense.amountMinor;

    for (const payer of expense.payers) {
      ensureEntry(payer.userId).totalPaidMinor += payer.amountPaidMinor;
    }

    for (const split of expense.splits) {
      ensureEntry(split.userId).totalShareMinor += split.amountOwedMinor;
    }
  }

  for (const settlement of settlements) {
    if (settlement.status !== "COMPLETED") continue;
    ensureEntry(settlement.fromUserId).settlementsPaidMinor +=
      settlement.amountMinor;
    ensureEntry(settlement.toUserId).settlementsReceivedMinor +=
      settlement.amountMinor;
  }

  const balances: MemberBalance[] = [];
  for (const entry of map.values()) {
    entry.rawNetMinor = entry.totalPaidMinor - entry.totalShareMinor;
    entry.netBalanceMinor =
      entry.rawNetMinor +
      entry.settlementsPaidMinor -
      entry.settlementsReceivedMinor;
    balances.push(entry);
  }

  balances.sort((a, b) => b.netBalanceMinor - a.netBalanceMinor);

  const suggestedTransfers = simplifyDebts(balances);

  return {
    totalExpenditureMinor,
    balances,
    suggestedTransfers,
  };
}

/**
 * Greedy cash-flow simplification: matches largest debtor with largest creditor
 * to minimize the number of transfers required to settle all balances to zero.
 */
export function simplifyDebts(
  balances: Pick<MemberBalance, "userId" | "netBalanceMinor">[]
): SuggestedTransfer[] {
  const creditors = balances
    .filter((b) => b.netBalanceMinor > 0)
    .map((b) => ({ userId: b.userId, amount: b.netBalanceMinor }))
    .sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));

  const debtors = balances
    .filter((b) => b.netBalanceMinor < 0)
    .map((b) => ({ userId: b.userId, amount: -b.netBalanceMinor }))
    .sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));

  const transfers: SuggestedTransfer[] = [];

  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];

    const settleAmount = Math.min(debtor.amount, creditor.amount);
    if (settleAmount > 0) {
      transfers.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountMinor: settleAmount,
      });
    }

    debtor.amount -= settleAmount;
    creditor.amount -= settleAmount;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transfers;
}

/**
 * Validates that a proposed settlement does not exceed the debtor's outstanding debt
 * or the creditor's outstanding receivable on the trip ledger.
 */
export function validateSettlementAgainstLedger(
  ledger: TripLedgerResult,
  fromUserId: string,
  toUserId: string,
  amountMinor: number
): void {
  assertSafePositiveInt(amountMinor, "Settlement amount");
  if (fromUserId === toUserId) {
    throw new Error("Payer and receiver cannot be the same person");
  }

  const fromBal = ledger.balances.find((b) => b.userId === fromUserId);
  const toBal = ledger.balances.find((b) => b.userId === toUserId);

  if (!fromBal || !toBal) {
    throw new Error("Both users must belong to the trip");
  }

  if (fromBal.netBalanceMinor >= 0) {
    throw new Error(`${fromBal.name} does not owe any money on this trip`);
  }

  if (toBal.netBalanceMinor <= 0) {
    throw new Error(`${toBal.name} is not owed any money on this trip`);
  }

  const maxPayable = Math.abs(fromBal.netBalanceMinor);
  if (amountMinor > maxPayable) {
    throw new Error(
      `Settlement amount (${amountMinor}) exceeds ${fromBal.name}'s outstanding debt (${maxPayable})`
    );
  }

  if (amountMinor > toBal.netBalanceMinor) {
    throw new Error(
      `Settlement amount (${amountMinor}) exceeds ${toBal.name}'s receivable balance (${toBal.netBalanceMinor})`
    );
  }
}

