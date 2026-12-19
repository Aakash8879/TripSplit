import { describe, expect, it } from "vitest";
import {
  calculateTripLedger,
  validateAdvanceTransfer,
  validateSettlementAgainstLedger,
} from "@/lib/finance/engine";
import {
  computeFxRateMicros,
  convertMinorWithFxRate,
  formatFxRate,
} from "@/lib/fx";
import { resolveExpenseMoneyAndSplits } from "@/lib/services/expense-payload";

describe("FX conversion helpers", () => {
  it("converts foreign minor units with integer rounding", () => {
    // $100.00 @ 85.50 INR = ₹8,550.00
    expect(convertMinorWithFxRate(100_00, 85_500_000)).toBe(8550_00);
    // 100 THB @ 2.465 INR = ₹246.50
    expect(convertMinorWithFxRate(100_00, 2_465_000)).toBe(246_50);
    expect(formatFxRate(85_500_000)).toBe("85.5");
    expect(formatFxRate(2_465_000)).toBe("2.465");
  });

  it("derives fxRateMicros from original and converted amounts", () => {
    const rate = computeFxRateMicros(100_00, 8550_00);
    expect(rate).toBe(85_500_000);
  });

  it("resolves foreign-currency itemized splits into exact trip currency totals", () => {
    // Trip in INR. Bill in THB: Pad Thai 300 THB (A & B), Beer 200 THB (B) + 50 THB tax = 550 THB.
    // 550 THB @ 2.50 INR = ₹1,375.00 (1375_00)
    const out = resolveExpenseMoneyAndSplits({
      tripCurrency: "INR",
      amountMinor: 1375_00,
      originalCurrency: "THB",
      originalAmountMinor: 550_00,
      fxRateMicros: 2_500_000,
      splitMethod: "ITEMIZED",
      payers: [{ userId: "a", amountPaidMinor: 1375_00 }],
      participants: [],
      items: [
        { name: "Pad Thai", amountMinor: 300_00, userIds: ["a", "b"] },
        { name: "Beer", amountMinor: 200_00, userIds: ["b"] },
      ],
      taxMinor: 50_00,
      discountMinor: 0,
    });

    expect(out.amountMinor).toBe(1375_00);
    expect(out.originalCurrency).toBe("THB");
    expect(out.originalAmountMinor).toBe(550_00);
    const sum = out.calculatedSplits.reduce(
      (acc, s) => acc + s.amountOwedMinor,
      0
    );
    expect(sum).toBe(1375_00);
  });
});

describe("Pool advances / pre-trip kitty", () => {
  const members = [
    { userId: "aakash", name: "Aakash", username: "a", avatarUrl: null, status: "ACTIVE" as const },
    { userId: "rahul", name: "Rahul", username: "r", avatarUrl: null, status: "ACTIVE" as const },
  ];

  it("allows pre-trip advances before any expenses exist and tracks pool holder balance", () => {
    const emptyLedger = calculateTripLedger(members, [], []);
    expect(() =>
      validateSettlementAgainstLedger(emptyLedger, "rahul", "aakash", 3000_00)
    ).toThrow(/does not owe/);

    expect(() =>
      validateAdvanceTransfer(emptyLedger, "rahul", "aakash", 3000_00)
    ).not.toThrow();

    const ledgerWithAdvance = calculateTripLedger(
      members,
      [
        {
          id: "e1",
          amountMinor: 2000_00,
          isDeleted: false,
          payers: [{ userId: "aakash", amountPaidMinor: 2000_00 }],
          splits: [
            { userId: "aakash", amountOwedMinor: 1000_00 },
            { userId: "rahul", amountOwedMinor: 1000_00 },
          ],
        },
      ],
      [
        {
          id: "adv1",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 3000_00,
          kind: "ADVANCE",
          status: "COMPLETED",
        },
      ]
    );

    expect(ledgerWithAdvance.totalAdvancesMinor).toBe(3000_00);
    expect(ledgerWithAdvance.poolHolders).toHaveLength(1);
    expect(ledgerWithAdvance.poolHolders[0].remainingPoolMinor).toBe(1000_00);
    const byId = Object.fromEntries(
      ledgerWithAdvance.balances.map((b) => [b.userId, b.netBalanceMinor])
    );
    // Rahul sent 3000 advance and his share was 1000 -> owed 2000 back
    expect(byId.rahul).toBe(2000_00);
    expect(byId.aakash).toBe(-2000_00);
  });
});
