export type SplitMethodType =
  | "EQUAL"
  | "EXACT"
  | "PERCENTAGE"
  | "UNEQUAL"
  | "SHARES"
  | "ITEMIZED";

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
  /** Required for SHARES in hundredths of a share (100 = 1 share) */
  shareWeightUnits?: number;
}

export interface ExpenseItemInput {
  name: string;
  amountMinor: number;
  userIds: string[];
}

export interface CalculatedSplit {
  userId: string;
  amountOwedMinor: number;
  percentageBps: number | null;
  shareWeightUnits: number | null;
}

export interface CalculateSplitsInput {
  totalAmountMinor: number;
  splitMethod: SplitMethodType;
  participants: SplitParticipantInput[];
  items?: ExpenseItemInput[];
  taxMinor?: number;
  discountMinor?: number;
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
 * Distributes `totalMinor` across `entries` proportionally to integer `weight`
 * using BigInt-safe Hamilton (largest remainder) rounding.
 */
export function allocateByWeights(
  totalMinor: number,
  entries: Array<{ userId: string; weight: number }>
): Map<string, number> {
  assertSafeNonNegativeInt(totalMinor, "Allocation total");
  const result = new Map<string, number>();
  if (entries.length === 0) return result;
  if (totalMinor === 0) {
    for (const e of entries) result.set(e.userId, 0);
    return result;
  }

  let totalWeight = BigInt(0);
  for (const e of entries) {
    assertSafeNonNegativeInt(e.weight, `Weight for ${e.userId}`);
    totalWeight += BigInt(e.weight);
  }
  if (totalWeight <= BigInt(0)) {
    throw new Error("Total share weight must be greater than zero");
  }

  const totalBig = BigInt(totalMinor);
  const allocations = entries.map((e) => {
    const numerator = totalBig * BigInt(e.weight);
    const base = Number(numerator / totalWeight);
    const remainder = numerator % totalWeight;
    return { userId: e.userId, base, remainder };
  });

  const allocatedSum = allocations.reduce((acc, a) => acc + a.base, 0);
  let leftover = totalMinor - allocatedSum;

  const byRemainder = [...allocations].sort((a, b) => {
    if (b.remainder !== a.remainder) {
      return b.remainder > a.remainder ? 1 : -1;
    }
    return a.userId.localeCompare(b.userId);
  });

  for (const item of byRemainder) {
    if (leftover <= 0) break;
    item.base += 1;
    leftover -= 1;
  }

  for (const item of allocations) {
    result.set(item.userId, item.base);
  }
  return result;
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
 * Computes exact integer minor-unit splits for EQUAL, EXACT, PERCENTAGE, UNEQUAL, SHARES, or ITEMIZED.
 * Guarantees that the sum of all splits equals totalAmountMinor.
 */
export function calculateSplits(input: CalculateSplitsInput): CalculatedSplit[] {
  const { totalAmountMinor, splitMethod, participants } = input;
  assertSafePositiveInt(totalAmountMinor, "Expense total amount");

  if (splitMethod === "ITEMIZED") {
    return calculateItemizedSplits({
      totalAmountMinor,
      items: input.items ?? [],
      taxMinor: input.taxMinor ?? 0,
      discountMinor: input.discountMinor ?? 0,
    });
  }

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
      shareWeightUnits: null,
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
        shareWeightUnits: null,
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

    const allocated = allocateByWeights(
      totalAmountMinor,
      participants.map((p) => ({ userId: p.userId, weight: p.percentageBps! }))
    );

    return participants.map((p) => ({
      userId: p.userId,
      amountOwedMinor: allocated.get(p.userId) ?? 0,
      percentageBps: p.percentageBps!,
      shareWeightUnits: null,
    }));
  }

  if (splitMethod === "SHARES") {
    let totalWeight = 0;
    for (const p of participants) {
      const weight = p.shareWeightUnits;
      if (weight === undefined) {
        throw new Error(`Missing share weight for ${p.userId}`);
      }
      assertSafeNonNegativeInt(weight, `Share weight for ${p.userId}`);
      totalWeight += weight;
    }

    if (totalWeight <= 0) {
      throw new Error("Total shares must be greater than zero");
    }

    const allocated = allocateByWeights(
      totalAmountMinor,
      participants.map((p) => ({
        userId: p.userId,
        weight: p.shareWeightUnits!,
      }))
    );

    return participants.map((p) => ({
      userId: p.userId,
      amountOwedMinor: allocated.get(p.userId) ?? 0,
      percentageBps: null,
      shareWeightUnits: p.shareWeightUnits!,
    }));
  }

  throw new Error(`Unsupported split method: ${splitMethod}`);
}

/**
 * Splits an itemized bill across assignees per line item, then proportionally
 * distributes tax/tip (+) and discounts (-) so every rupee sums exactly.
 */
export function calculateItemizedSplits({
  totalAmountMinor,
  items,
  taxMinor = 0,
  discountMinor = 0,
}: {
  totalAmountMinor: number;
  items: ExpenseItemInput[];
  taxMinor?: number;
  discountMinor?: number;
}): CalculatedSplit[] {
  assertSafePositiveInt(totalAmountMinor, "Expense total amount");
  assertSafeNonNegativeInt(taxMinor, "Tax / tip amount");
  assertSafeNonNegativeInt(discountMinor, "Discount amount");

  if (!items || items.length === 0) {
    throw new Error("Add at least one bill item");
  }

  const subtotalByUser = new Map<string, number>();
  let subtotalMinor = 0;

  for (const item of items) {
    if (!item.name.trim()) {
      throw new Error("Each item must have a name");
    }
    assertSafePositiveInt(item.amountMinor, `Amount for item "${item.name}"`);
    const uniqueUsers = Array.from(new Set(item.userIds.filter(Boolean)));
    if (uniqueUsers.length === 0) {
      throw new Error(`Select at least one person for "${item.name}"`);
    }

    subtotalMinor += item.amountMinor;

    const count = uniqueUsers.length;
    const base = Math.floor(item.amountMinor / count);
    const remainder = item.amountMinor % count;
    const sorted = [...uniqueUsers].sort((a, b) => a.localeCompare(b));
    const extraSet = new Set(sorted.slice(0, remainder));

    for (const userId of uniqueUsers) {
      const share = base + (extraSet.has(userId) ? 1 : 0);
      subtotalByUser.set(userId, (subtotalByUser.get(userId) ?? 0) + share);
    }
  }

  const expectedTotal = subtotalMinor + taxMinor - discountMinor;
  if (expectedTotal !== totalAmountMinor) {
    throw new Error(
      `Items subtotal + tax - discount (${expectedTotal}) does not equal expense total (${totalAmountMinor})`
    );
  }

  const userIds = Array.from(subtotalByUser.keys()).sort((a, b) =>
    a.localeCompare(b)
  );

  const taxAlloc = allocateByWeights(
    taxMinor,
    userIds.map((userId) => ({
      userId,
      weight: subtotalByUser.get(userId) ?? 0,
    }))
  );

  const afterTaxByUser = new Map<string, number>();
  for (const userId of userIds) {
    afterTaxByUser.set(
      userId,
      (subtotalByUser.get(userId) ?? 0) + (taxAlloc.get(userId) ?? 0)
    );
  }

  const discountAlloc = allocateByWeights(
    discountMinor,
    userIds.map((userId) => ({
      userId,
      weight: afterTaxByUser.get(userId) ?? 0,
    }))
  );

  return userIds.map((userId) => ({
    userId,
    amountOwedMinor:
      (afterTaxByUser.get(userId) ?? 0) - (discountAlloc.get(userId) ?? 0),
    percentageBps: null,
    shareWeightUnits: null,
  }));
}

export interface LedgerMemberInput {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  status: "ACTIVE" | "INACTIVE";
  isGuest?: boolean;
  upiId?: string | null;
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
  kind?: "SETTLEMENT" | "ADVANCE";
  status: "PENDING" | "COMPLETED" | "REVERSED";
}

export interface PoolHolderSummary {
  userId: string;
  name: string;
  avatarUrl: string | null;
  advancesReceivedMinor: number;
  totalPaidMinor: number;
  /** advancesReceived - totalPaid; > 0 means advance cash still remaining with this holder */
  remainingPoolMinor: number;
}

export interface MemberBalance {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  status: "ACTIVE" | "INACTIVE";
  isGuest: boolean;
  upiId: string | null;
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
  totalAdvancesMinor: number;
  poolHolders: PoolHolderSummary[];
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
      isGuest: Boolean(m.isGuest),
      upiId: m.upiId ?? null,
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
        isGuest: false,
        upiId: null,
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

  let totalAdvancesMinor = 0;
  const advancesReceivedByUser = new Map<string, number>();

  for (const settlement of settlements) {
    if (settlement.status !== "COMPLETED") continue;
    ensureEntry(settlement.fromUserId).settlementsPaidMinor +=
      settlement.amountMinor;
    ensureEntry(settlement.toUserId).settlementsReceivedMinor +=
      settlement.amountMinor;
    if (settlement.kind === "ADVANCE") {
      totalAdvancesMinor += settlement.amountMinor;
      advancesReceivedByUser.set(
        settlement.toUserId,
        (advancesReceivedByUser.get(settlement.toUserId) ?? 0) +
          settlement.amountMinor
      );
    }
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

  const poolHolders: PoolHolderSummary[] = Array.from(
    advancesReceivedByUser.entries()
  )
    .map(([userId, advancesReceivedMinor]) => {
      const entry = map.get(userId)!;
      return {
        userId,
        name: entry.name,
        avatarUrl: entry.avatarUrl,
        advancesReceivedMinor,
        totalPaidMinor: entry.totalPaidMinor,
        remainingPoolMinor: advancesReceivedMinor - entry.totalPaidMinor,
      };
    })
    .sort((a, b) => b.advancesReceivedMinor - a.advancesReceivedMinor);

  const suggestedTransfers = simplifyDebts(balances);

  return {
    totalExpenditureMinor,
    totalAdvancesMinor,
    poolHolders,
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

/**
 * Validates a pre-trip advance or shared kitty deposit between two trip members.
 * Unlike settlements, advances are allowed even before any expenses are logged.
 */
export function validateAdvanceTransfer(
  ledger: TripLedgerResult,
  fromUserId: string,
  toUserId: string,
  amountMinor: number
): void {
  assertSafePositiveInt(amountMinor, "Advance amount");
  if (fromUserId === toUserId) {
    throw new Error("Sender and holder cannot be the same person");
  }

  const fromBal = ledger.balances.find((b) => b.userId === fromUserId);
  const toBal = ledger.balances.find((b) => b.userId === toUserId);

  if (!fromBal || !toBal) {
    throw new Error("Both users must belong to the trip");
  }
}

