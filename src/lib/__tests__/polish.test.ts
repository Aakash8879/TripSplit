import { describe, expect, it } from "vitest";
import { calculateTripLedger } from "@/lib/finance/engine";
import { buildExpenseUpdateDiff } from "@/lib/services/expense-diff";

describe("buildExpenseUpdateDiff", () => {
  it("produces concise field-level diffs for amount, title, receipt, and participants", () => {
    const names = new Map([
      ["a", "Aakash"],
      ["b", "Rahul"],
      ["c", "Priya"],
    ]);

    const { changes, summary } = buildExpenseUpdateDiff(
      {
        title: "Cab",
        amountMinor: 2100_00,
        currency: "INR",
        category: "TRANSPORT",
        splitMethod: "EQUAL",
        expenseDate: new Date("2026-12-10T00:00:00.000Z"),
        receiptUrl: null,
        payers: [{ userId: "a", amountPaidMinor: 2100_00 }],
        splits: [
          { userId: "a", amountOwedMinor: 1050_00 },
          { userId: "b", amountOwedMinor: 1050_00 },
        ],
      },
      {
        title: "Airport Cab",
        amountMinor: 1200_00,
        currency: "INR",
        category: "TRANSPORT",
        splitMethod: "EQUAL",
        expenseDate: new Date("2026-12-10T00:00:00.000Z"),
        receiptUrl: "/api/trips/t1/receipts/r1",
        payers: [{ userId: "a", amountPaidMinor: 1200_00 }],
        splits: [
          { userId: "a", amountOwedMinor: 400_00 },
          { userId: "b", amountOwedMinor: 400_00 },
          { userId: "c", amountOwedMinor: 400_00 },
        ],
      },
      names
    );

    expect(changes).toContain('Title: "Cab" → "Airport Cab"');
    expect(changes.some((c) => c.startsWith("Amount:"))).toBe(true);
    expect(changes).toContain("Receipt attached");
    expect(changes).toContain("Added to split: Priya");
    expect(summary).toContain('updated "Airport Cab"');
  });
});

describe("2-step pending settlements in ledger", () => {
  const members = [
    { userId: "a", name: "Aakash", username: "a", avatarUrl: null, status: "ACTIVE" as const },
    { userId: "b", name: "Rahul", username: "b", avatarUrl: null, status: "ACTIVE" as const },
  ];

  it("does not clear balances until PENDING settlement is COMPLETED", () => {
    const expenses = [
      {
        id: "e1",
        amountMinor: 1000_00,
        isDeleted: false,
        payers: [{ userId: "a", amountPaidMinor: 1000_00 }],
        splits: [
          { userId: "a", amountOwedMinor: 500_00 },
          { userId: "b", amountOwedMinor: 500_00 },
        ],
      },
    ];

    const pendingLedger = calculateTripLedger(members, expenses, [
      {
        id: "s1",
        fromUserId: "b",
        toUserId: "a",
        amountMinor: 500_00,
        status: "PENDING",
      },
    ]);
    expect(pendingLedger.suggestedTransfers).toEqual([
      { fromUserId: "b", toUserId: "a", amountMinor: 500_00 },
    ]);

    const confirmedLedger = calculateTripLedger(members, expenses, [
      {
        id: "s1",
        fromUserId: "b",
        toUserId: "a",
        amountMinor: 500_00,
        status: "COMPLETED",
      },
    ]);
    expect(confirmedLedger.suggestedTransfers).toHaveLength(0);
  });
});
