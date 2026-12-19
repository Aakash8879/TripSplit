import { describe, expect, it } from "vitest";
import { calculateTripLedger } from "@/lib/finance/engine";
import { buildPairHisab, coverShares } from "@/lib/pair-hisab";
import type { TripWithLedger } from "@/lib/services/trip-ledger";

const ids = ["a", "b", "c"];
const user = (id: string) => ({ id, name: id, avatarUrl: null });
const day = (n: number) => new Date(Date.UTC(2026, 11, n));

/** paid and shares are keyed by person */
function makeTrip(
  expenses: { paid: Record<string, number>; shares: Record<string, number> }[],
  settlements: [
    from: string,
    to: string,
    amount: number,
    status?: "COMPLETED" | "REVERSED",
  ][] = [],
): TripWithLedger {
  const full = expenses.map(({ paid, shares }, i) => ({
    id: `e${i}`,
    title: `Expense ${i}`,
    description: null,
    amountMinor: Object.values(paid).reduce((x, y) => x + y, 0),
    currency: "INR",
    originalAmountMinor: null,
    originalCurrency: null,
    fxRateMicros: null,
    category: "FOOD",
    splitMethod: "EXACT",
    expenseDate: day(i + 1),
    receiptUrl: null,
    taxMinor: 0,
    discountMinor: 0,
    isFlagged: false,
    flagReason: null,
    flaggedAt: null,
    flaggedBy: null,
    createdAt: day(i + 1),
    createdBy: { id: "a", name: "a" },
    payers: Object.entries(paid).map(([userId, amountPaidMinor]) => ({
      userId,
      amountPaidMinor,
      user: user(userId),
    })),
    participants: Object.keys(shares).map((userId) => ({
      userId,
      user: user(userId),
    })),
    splits: Object.entries(shares).map(([userId, amountOwedMinor]) => ({
      userId,
      amountOwedMinor,
      percentageBps: null,
      shareWeightUnits: null,
      user: user(userId),
    })),
    items: [],
  }));
  const payments = settlements.map(
    ([fromUserId, toUserId, amountMinor, status = "COMPLETED" as const], i) => ({
      id: `s${i}`,
      fromUserId,
      toUserId,
      amountMinor,
      currency: "INR",
      kind: "SETTLEMENT" as const,
      status,
      note: null,
      settledAt: day(10 + i),
      confirmedAt: null,
      fromUser: user(fromUserId),
      toUser: user(toUserId),
    }),
  );
  return {
    trip: {
      id: "t",
      name: "Trip",
      destination: "Goa",
      description: null,
      startDate: day(1),
      endDate: day(5),
      budgetMinor: null,
      currency: "INR",
      isArchived: false,
      isLocked: false,
      createdById: "a",
      createdAt: day(1),
    },
    ledger: calculateTripLedger(
      ids.map((id) => ({
        userId: id,
        name: id,
        username: id,
        avatarUrl: null,
        status: "ACTIVE" as const,
      })),
      full.map((e) => ({ ...e, isDeleted: false })),
      payments,
    ),
    // The service returns newest first
    expenses: full.reverse(),
    presets: [],
    settlements: payments.reverse(),
    activityLogs: [],
  };
}

describe("coverShares", () => {
  const sum = (values: Iterable<number>) =>
    [...values].reduce((x, y) => x + y, 0);

  it.each([
    [[500, 500, 501], [1001, 500]],
    [[34, 33, 33], [33, 33, 34]],
    [[0, 1, 1], [1, 1]],
    [[2_000_000_001, 1], [1_999_999_999, 3]],
  ])("uses up shares %j and payments %j exactly", (shares, paid) => {
    const covered = coverShares(
      shares.map((amountOwedMinor, i) => ({ userId: ids[i], amountOwedMinor })),
      paid.map((amountPaidMinor, i) => ({ userId: ids[i], amountPaidMinor })),
    );
    shares.forEach((share, i) =>
      expect(sum(covered.get(ids[i])!.values())).toBe(share),
    );
    paid.forEach((amount, i) =>
      expect(sum([...covered.values()].map((c) => c.get(ids[i])!))).toBe(
        amount,
      ),
    );
    for (const row of covered.values()) {
      expect(Math.min(...row.values())).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("buildPairHisab", () => {
  it("keeps only what one paid for the other, oldest first", () => {
    const hisab = buildPairHisab(
      makeTrip([
        { paid: { a: 900 }, shares: { a: 300, b: 300, c: 300 } },
        { paid: { c: 600 }, shares: { a: 200, b: 200, c: 200 } },
        { paid: { b: 400 }, shares: { a: 100, b: 300 } },
        { paid: { b: 50 }, shares: { b: 50 } },
      ]),
      "a",
      "b",
    );
    expect(
      hisab.items.map((i) => [i.expense.id, i.aOwesMinor, i.bOwesMinor]),
    ).toEqual([
      ["e0", 0, 300],
      ["e2", 100, 0],
    ]);
    expect(hisab.directMinor).toBe(-200);
  });

  it("gives the mirror image when the two are swapped", () => {
    const trip = makeTrip(
      [
        { paid: { a: 700, b: 300 }, shares: { a: 333, b: 333, c: 334 } },
        { paid: { b: 101 }, shares: { a: 51, b: 50 } },
      ],
      [["b", "a", 40]],
    );
    const ab = buildPairHisab(trip, "a", "b");
    const ba = buildPairHisab(trip, "b", "a");
    expect(ab.aOwesMinor).toBe(ba.bOwesMinor);
    expect(ab.bOwesMinor).toBe(ba.aOwesMinor);
    expect(ab.directMinor).toBe(-ba.directMinor);
  });

  it("counts payments but not reversed ones", () => {
    const hisab = buildPairHisab(
      makeTrip(
        [{ paid: { a: 1000 }, shares: { a: 500, b: 500 } }],
        [
          ["b", "a", 200],
          ["b", "a", 100, "REVERSED"],
        ],
      ),
      "a",
      "b",
    );
    expect(hisab.payments).toHaveLength(1);
    expect(hisab.directMinor).toBe(-300);
    expect(hisab.planned).toMatchObject({ fromUserId: "b", amountMinor: 300 });
  });

  it("adds up to each person's trip balance across everyone", () => {
    const trip = makeTrip(
      [
        { paid: { a: 1001, b: 500 }, shares: { a: 500, b: 500, c: 501 } },
        { paid: { c: 799 }, shares: { a: 267, b: 266, c: 266 } },
      ],
      [["c", "a", 70]],
    );
    for (const me of ids) {
      const owes = ids
        .filter((other) => other !== me)
        .reduce((sum, o) => sum + buildPairHisab(trip, me, o).directMinor, 0);
      const balance = trip.ledger.balances.find((b) => b.userId === me)!;
      expect(0 - owes).toBe(balance.netBalanceMinor);
    }
  });

  it("can differ from the plan, which routes debts through fewer payments", () => {
    // b owes a, c owes b: the plan has c pay a directly
    const trip = makeTrip([
      { paid: { a: 100 }, shares: { b: 100 } },
      { paid: { b: 100 }, shares: { c: 100 } },
    ]);
    const hisab = buildPairHisab(trip, "a", "b");
    expect(hisab.directMinor).toBe(-100);
    expect(hisab.planned).toBeNull();
  });
});
