import { describe, it, expect } from "vitest";
import {
  calculateSplits,
  validatePayers,
  calculateTripLedger,
  simplifyDebts,
  validateSettlementAgainstLedger,
  type LedgerMemberInput,
} from "../engine";

const MEMBERS: LedgerMemberInput[] = [
  { userId: "aakash", name: "Aakash", username: "a@x.com", avatarUrl: null, status: "ACTIVE" },
  { userId: "rahul", name: "Rahul", username: "r@x.com", avatarUrl: null, status: "ACTIVE" },
  { userId: "priya", name: "Priya", username: "p@x.com", avatarUrl: null, status: "ACTIVE" },
  { userId: "aman", name: "Aman", username: "am@x.com", avatarUrl: null, status: "ACTIVE" },
];

function expectZeroSum(balances: { netBalanceMinor: number }[]) {
  const sum = balances.reduce((acc, b) => acc + b.netBalanceMinor, 0);
  expect(sum).toBe(0);
}

describe("Financial Splitting Engine", () => {
  it("handles equal splitting among four friends and multiple payers (prompt example)", () => {
    const total = 9000_00;
    const payers = validatePayers(total, [
      { userId: "aakash", amountPaidMinor: 5000_00 },
      { userId: "rahul", amountPaidMinor: 2000_00 },
      { userId: "priya", amountPaidMinor: 1500_00 },
      { userId: "aman", amountPaidMinor: 500_00 },
    ]);

    const splits = calculateSplits({
      totalAmountMinor: total,
      splitMethod: "EQUAL",
      participants: MEMBERS.map((m) => ({ userId: m.userId })),
    });

    expect(splits.every((s) => s.amountOwedMinor === 2250_00)).toBe(true);

    const ledger = calculateTripLedger(
      MEMBERS,
      [{ id: "e1", amountMinor: total, isDeleted: false, payers, splits }],
      []
    );

    const byId = Object.fromEntries(ledger.balances.map((b) => [b.userId, b]));
    expect(byId.aakash.netBalanceMinor).toBe(2750_00);
    expect(byId.rahul.netBalanceMinor).toBe(-250_00);
    expect(byId.priya.netBalanceMinor).toBe(-750_00);
    expect(byId.aman.netBalanceMinor).toBe(-1750_00);
    expectZeroSum(ledger.balances);

    expect(ledger.suggestedTransfers).toEqual([
      { fromUserId: "aman", toUserId: "aakash", amountMinor: 1750_00 },
      { fromUserId: "priya", toUserId: "aakash", amountMinor: 750_00 },
      { fromUserId: "rahul", toUserId: "aakash", amountMinor: 250_00 },
    ]);
  });

  it("handles two friends paying for one expense with unequal participant shares", () => {
    const total = 1000_00;
    const payers = validatePayers(total, [
      { userId: "aakash", amountPaidMinor: 700_00 },
      { userId: "rahul", amountPaidMinor: 300_00 },
    ]);
    const splits = calculateSplits({
      totalAmountMinor: total,
      splitMethod: "UNEQUAL",
      participants: [
        { userId: "aakash", amountOwedMinor: 200_00 },
        { userId: "rahul", amountOwedMinor: 200_00 },
        { userId: "priya", amountOwedMinor: 400_00 },
        { userId: "aman", amountOwedMinor: 200_00 },
      ],
    });

    const ledger = calculateTripLedger(
      MEMBERS,
      [{ id: "e1", amountMinor: total, isDeleted: false, payers, splits }],
      []
    );

    const byId = Object.fromEntries(ledger.balances.map((b) => [b.userId, b]));
    expect(byId.aakash.netBalanceMinor).toBe(500_00);
    expect(byId.rahul.netBalanceMinor).toBe(100_00);
    expect(byId.priya.netBalanceMinor).toBe(-400_00);
    expect(byId.aman.netBalanceMinor).toBe(-200_00);
    expectZeroSum(ledger.balances);
  });

  it("handles rounding edge cases for equal split (e.g. ₹100 / 3 = 3334 + 3333 + 3333)", () => {
    const splits = calculateSplits({
      totalAmountMinor: 100_00,
      splitMethod: "EQUAL",
      participants: [
        { userId: "aakash" },
        { userId: "priya" },
        { userId: "rahul" },
      ],
    });

    const sum = splits.reduce((acc, s) => acc + s.amountOwedMinor, 0);
    expect(sum).toBe(100_00);
    expect(splits.map((s) => s.amountOwedMinor).sort()).toEqual([3333, 3333, 3334]);
  });

  it("handles percentage splitting with remainder paise (Hamilton largest remainder)", () => {
    const splits = calculateSplits({
      totalAmountMinor: 101,
      splitMethod: "PERCENTAGE",
      participants: [
        { userId: "aakash", percentageBps: 5000 },
        { userId: "rahul", percentageBps: 3000 },
        { userId: "priya", percentageBps: 2000 },
      ],
    });

    const sum = splits.reduce((acc, s) => acc + s.amountOwedMinor, 0);
    expect(sum).toBe(101);
    const byId = Object.fromEntries(splits.map((s) => [s.userId, s.amountOwedMinor]));
    expect(byId.aakash).toBe(51);
    expect(byId.rahul).toBe(30);
    expect(byId.priya).toBe(20);
  });

  it("handles exact and unequal splitting and rejects mismatched sums", () => {
    const splits = calculateSplits({
      totalAmountMinor: 500_00,
      splitMethod: "EXACT",
      participants: [
        { userId: "aakash", amountOwedMinor: 300_00 },
        { userId: "rahul", amountOwedMinor: 200_00 },
      ],
    });
    expect(splits).toHaveLength(2);

    expect(() =>
      calculateSplits({
        totalAmountMinor: 500_00,
        splitMethod: "UNEQUAL",
        participants: [
          { userId: "aakash", amountOwedMinor: 300_00 },
          { userId: "rahul", amountOwedMinor: 150_00 },
        ],
      })
    ).toThrow(/does not equal/);
  });

  it("excludes non-participants correctly (payer excluded from their own expense share)", () => {
    const splits = calculateSplits({
      totalAmountMinor: 1000_00,
      splitMethod: "EQUAL",
      participants: [{ userId: "rahul" }, { userId: "priya" }],
    });

    const ledger = calculateTripLedger(
      MEMBERS,
      [
        {
          id: "e1",
          amountMinor: 1000_00,
          isDeleted: false,
          payers: [{ userId: "aakash", amountPaidMinor: 1000_00 }],
          splits,
        },
      ],
      []
    );

    const byId = Object.fromEntries(ledger.balances.map((b) => [b.userId, b]));
    expect(byId.aakash.totalShareMinor).toBe(0);
    expect(byId.aakash.netBalanceMinor).toBe(1000_00);
    expect(byId.rahul.netBalanceMinor).toBe(-500_00);
    expect(byId.priya.netBalanceMinor).toBe(-500_00);
    expect(byId.aman.netBalanceMinor).toBe(0);
    expectZeroSum(ledger.balances);
  });

  it("handles multiple partial settlements and prevents over-settling", () => {
    const splits = calculateSplits({
      totalAmountMinor: 1000_00,
      splitMethod: "EQUAL",
      participants: [{ userId: "aakash" }, { userId: "rahul" }],
    });

    const baseExpense = {
      id: "e1",
      amountMinor: 1000_00,
      isDeleted: false,
      payers: [{ userId: "aakash", amountPaidMinor: 1000_00 }],
      splits,
    };

    // First partial settlement: ₹200
    const ledger1 = calculateTripLedger(
      MEMBERS.slice(0, 2),
      [baseExpense],
      [
        {
          id: "s1",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 200_00,
          status: "COMPLETED",
        },
      ]
    );
    expectZeroSum(ledger1.balances);

    // Second partial settlement: ₹150 (total settled = ₹350, remaining = ₹150)
    const ledger2 = calculateTripLedger(
      MEMBERS.slice(0, 2),
      [baseExpense],
      [
        {
          id: "s1",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 200_00,
          status: "COMPLETED",
        },
        {
          id: "s2",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 150_00,
          status: "COMPLETED",
        },
      ]
    );

    const byId2 = Object.fromEntries(ledger2.balances.map((b) => [b.userId, b]));
    expect(byId2.aakash.netBalanceMinor).toBe(150_00);
    expect(byId2.rahul.netBalanceMinor).toBe(-150_00);
    expectZeroSum(ledger2.balances);

    // Attempting to settle ₹200 when only ₹150 is owed must throw
    expect(() =>
      validateSettlementAgainstLedger(ledger2, "rahul", "aakash", 200_00)
    ).toThrow(/exceeds/);

    // Settling exact remaining ₹150 is allowed
    expect(() =>
      validateSettlementAgainstLedger(ledger2, "rahul", "aakash", 150_00)
    ).not.toThrow();
  });

  it("restores exact balances when a settlement is reversed", () => {
    const expense = {
      id: "e1",
      amountMinor: 1000_00,
      isDeleted: false,
      payers: [{ userId: "aakash", amountPaidMinor: 1000_00 }],
      splits: [
        { userId: "aakash", amountOwedMinor: 500_00 },
        { userId: "rahul", amountOwedMinor: 500_00 },
      ],
    };

    const ledgerReversed = calculateTripLedger(
      MEMBERS.slice(0, 2),
      [expense],
      [
        {
          id: "s1",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 500_00,
          status: "REVERSED",
        },
      ]
    );

    const byId = Object.fromEntries(ledgerReversed.balances.map((b) => [b.userId, b]));
    expect(byId.aakash.netBalanceMinor).toBe(500_00);
    expect(byId.rahul.netBalanceMinor).toBe(-500_00);
    expectZeroSum(ledgerReversed.balances);
  });

  it("handles edited and deleted expenses with existing settlements while preserving zero-sum", () => {
    // Suppose Rahul settled ₹500 for an expense that was later edited down to ₹600 total (₹300 share)
    const ledgerAfterEdit = calculateTripLedger(
      MEMBERS.slice(0, 2),
      [
        {
          id: "e1",
          amountMinor: 600_00,
          isDeleted: false,
          payers: [{ userId: "aakash", amountPaidMinor: 600_00 }],
          splits: [
            { userId: "aakash", amountOwedMinor: 300_00 },
            { userId: "rahul", amountOwedMinor: 300_00 },
          ],
        },
      ],
      [
        {
          id: "s1",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 500_00,
          status: "COMPLETED",
        },
      ]
    );

    const byIdEdit = Object.fromEntries(ledgerAfterEdit.balances.map((b) => [b.userId, b]));
    expect(byIdEdit.aakash.netBalanceMinor).toBe(-200_00);
    expect(byIdEdit.rahul.netBalanceMinor).toBe(200_00);
    expectZeroSum(ledgerAfterEdit.balances);

    // Deleted expense with existing settlement
    const ledgerAfterDelete = calculateTripLedger(
      MEMBERS.slice(0, 2),
      [
        {
          id: "e1",
          amountMinor: 1000_00,
          isDeleted: true,
          payers: [{ userId: "aakash", amountPaidMinor: 1000_00 }],
          splits: [
            { userId: "aakash", amountOwedMinor: 500_00 },
            { userId: "rahul", amountOwedMinor: 500_00 },
          ],
        },
      ],
      [
        {
          id: "s1",
          fromUserId: "rahul",
          toUserId: "aakash",
          amountMinor: 500_00,
          status: "COMPLETED",
        },
      ]
    );
    const byIdDel = Object.fromEntries(ledgerAfterDelete.balances.map((b) => [b.userId, b]));
    expect(byIdDel.aakash.netBalanceMinor).toBe(-500_00);
    expect(byIdDel.rahul.netBalanceMinor).toBe(500_00);
    expectZeroSum(ledgerAfterDelete.balances);
  });

  it("preserves historical obligations for inactive and reactivated members", () => {
    const inactiveRahul: LedgerMemberInput = {
      userId: "rahul",
      name: "Rahul",
      username: "r@x.com",
      avatarUrl: null,
      status: "INACTIVE",
    };

    const ledger = calculateTripLedger(
      [MEMBERS[0], inactiveRahul],
      [
        {
          id: "e1",
          amountMinor: 400_00,
          isDeleted: false,
          payers: [{ userId: "aakash", amountPaidMinor: 400_00 }],
          splits: [
            { userId: "aakash", amountOwedMinor: 200_00 },
            { userId: "rahul", amountOwedMinor: 200_00 },
          ],
        },
      ],
      []
    );

    const byId = Object.fromEntries(ledger.balances.map((b) => [b.userId, b]));
    expect(byId.rahul.status).toBe("INACTIVE");
    expect(byId.rahul.netBalanceMinor).toBe(-200_00);
    expect(byId.aakash.netBalanceMinor).toBe(200_00);
    expectZeroSum(ledger.balances);
  });

  it("rejects negative or zero amounts and invalid payer totals", () => {
    expect(() =>
      validatePayers(0, [{ userId: "aakash", amountPaidMinor: 0 }])
    ).toThrow();
    expect(() =>
      validatePayers(100, [{ userId: "aakash", amountPaidMinor: 50 }])
    ).toThrow(/does not equal/);
  });

  it("simplifies chain debts to minimal transfers", () => {
    const transfers = simplifyDebts([
      { userId: "a", netBalanceMinor: 1000 },
      { userId: "b", netBalanceMinor: 0 },
      { userId: "c", netBalanceMinor: -1000 },
    ]);
    expect(transfers).toEqual([
      { fromUserId: "c", toUserId: "a", amountMinor: 1000 },
    ]);
  });

  it("handles SHARES split with fractional weights and exact rounding", () => {
    // Couple (2x), solo (1x), half-share (0.5x) across ₹1,000 -> total 3.5 shares
    const splits = calculateSplits({
      totalAmountMinor: 1000_00,
      splitMethod: "SHARES",
      participants: [
        { userId: "couple", shareWeightUnits: 200 },
        { userId: "solo", shareWeightUnits: 100 },
        { userId: "kid", shareWeightUnits: 50 },
      ],
    });

    const sum = splits.reduce((acc, s) => acc + s.amountOwedMinor, 0);
    expect(sum).toBe(1000_00);
    const byId = Object.fromEntries(splits.map((s) => [s.userId, s]));
    expect(byId.couple.amountOwedMinor).toBe(57143);
    expect(byId.solo.amountOwedMinor).toBe(28571);
    expect(byId.kid.amountOwedMinor).toBe(14286);
    expect(byId.couple.shareWeightUnits).toBe(200);
  });

  it("handles ITEMIZED bill splits with proportional tax and discount", () => {
    // Starters ₹600 split between Aakash & Rahul (₹300 each)
    // Drinks ₹400 for Rahul only (₹400)
    // Subtotal = ₹1000; +₹100 GST (+10%) - ₹110 coupon (-10% of 1100) = ₹990
    // Aakash: 300 + 30 - 33 = 297; Rahul: 700 + 70 - 77 = 693
    const splits = calculateSplits({
      totalAmountMinor: 990_00,
      splitMethod: "ITEMIZED",
      participants: [],
      items: [
        { name: "Starters", amountMinor: 600_00, userIds: ["aakash", "rahul"] },
        { name: "Drinks", amountMinor: 400_00, userIds: ["rahul"] },
      ],
      taxMinor: 100_00,
      discountMinor: 110_00,
    });

    const byId = Object.fromEntries(splits.map((s) => [s.userId, s.amountOwedMinor]));
    expect(byId.aakash).toBe(297_00);
    expect(byId.rahul).toBe(693_00);
    expect(splits.reduce((acc, s) => acc + s.amountOwedMinor, 0)).toBe(990_00);
  });
});
