import { describe, expect, it } from "vitest";
import {
  calculateItemizedSplits,
  calculateSplits,
  calculateTripLedger,
  simplifyDebts,
  validatePayers,
  type SplitMethodType,
} from "../engine";

/** Deterministic PRNG so failures are reproducible. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const int = (r: () => number, lo: number, hi: number) =>
  lo + Math.floor(r() * (hi - lo + 1));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("finance invariants (randomised)", () => {
  it("every split method sums exactly to the total and never goes negative", () => {
    const r = rng(42);
    const methods: SplitMethodType[] = [
      "EQUAL",
      "EXACT",
      "UNEQUAL",
      "PERCENTAGE",
      "SHARES",
    ];
    for (let n = 0; n < 5000; n++) {
      const total = int(r, 1, 5_000_000);
      const count = int(r, 1, 9);
      const ids = Array.from({ length: count }, (_, i) => `u${i}`);
      const method = methods[int(r, 0, methods.length - 1)];

      let participants;
      if (method === "EQUAL") {
        participants = ids.map((userId) => ({ userId }));
      } else if (method === "PERCENTAGE") {
        // random bps summing to 10000
        const cuts = Array.from({ length: count - 1 }, () => int(r, 0, 10000)).sort((a, b) => a - b);
        const bps = [...cuts, 10000].map((c, i) => c - (i ? cuts[i - 1] : 0));
        participants = ids.map((userId, i) => ({ userId, percentageBps: bps[i] }));
      } else if (method === "SHARES") {
        participants = ids.map((userId) => ({
          userId,
          shareWeightUnits: int(r, 25, 1000),
        }));
      } else {
        const cuts = Array.from({ length: count - 1 }, () => int(r, 0, total)).sort((a, b) => a - b);
        const owed = [...cuts, total].map((c, i) => c - (i ? cuts[i - 1] : 0));
        participants = ids.map((userId, i) => ({ userId, amountOwedMinor: owed[i] }));
      }

      const out = calculateSplits({ totalAmountMinor: total, splitMethod: method, participants });
      expect(sum(out.map((s) => s.amountOwedMinor))).toBe(total);
      for (const s of out) expect(s.amountOwedMinor).toBeGreaterThanOrEqual(0);

      if (method === "EQUAL") {
        const amounts = out.map((s) => s.amountOwedMinor);
        expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThanOrEqual(1);
      }
      if (method === "PERCENTAGE") {
        // each share within 1 minor unit of the exact proportional value
        for (const s of out) {
          const exact = (total * (s.percentageBps ?? 0)) / 10000;
          expect(Math.abs(s.amountOwedMinor - exact)).toBeLessThan(1);
        }
      }
    }
  });

  it("itemized bills with random items, tax, and discount always sum to total and stay non-negative", () => {
    const r = rng(123);
    for (let n = 0; n < 3000; n++) {
      const count = int(r, 1, 8);
      const ids = Array.from({ length: count }, (_, i) => `u${i}`);
      const itemCount = int(r, 1, 10);
      const items = Array.from({ length: itemCount }, (_, k) => {
        const assigned = ids.filter(() => r() < 0.5);
        return {
          name: `Item ${k + 1}`,
          amountMinor: int(r, 1, 100_000),
          userIds: assigned.length ? assigned : [ids[int(r, 0, count - 1)]],
        };
      });
      const subtotal = sum(items.map((it) => it.amountMinor));
      const taxMinor = int(r, 0, Math.floor(subtotal * 0.3));
      const discountMinor = int(r, 0, subtotal + taxMinor - 1);
      const totalAmountMinor = subtotal + taxMinor - discountMinor;

      const out = calculateItemizedSplits({
        totalAmountMinor,
        items,
        taxMinor,
        discountMinor,
      });
      expect(sum(out.map((s) => s.amountOwedMinor))).toBe(totalAmountMinor);
      for (const s of out) expect(s.amountOwedMinor).toBeGreaterThanOrEqual(0);
    }
  });

  it("ledger is zero-sum and suggested transfers fully settle everyone", () => {
    const r = rng(7);
    for (let n = 0; n < 1500; n++) {
      const count = int(r, 2, 8);
      const ids = Array.from({ length: count }, (_, i) => `u${i}`);
      const members = ids.map((id) => ({
        userId: id, name: id, username: `${id}@x`, avatarUrl: null, status: "ACTIVE" as const,
      }));

      const expenses = Array.from({ length: int(r, 1, 12) }, (_, k) => {
        const total = int(r, 1, 1_000_000);
        const participants = ids.filter(() => r() < 0.7);
        const parts = participants.length ? participants : [ids[0]];
        const payer = ids[int(r, 0, count - 1)];
        const splits = calculateSplits({
          totalAmountMinor: total,
          splitMethod: "EQUAL",
          participants: parts.map((userId) => ({ userId })),
        });
        validatePayers(total, [{ userId: payer, amountPaidMinor: total }]);
        return {
          id: `e${k}`, amountMinor: total, isDeleted: r() < 0.1,
          payers: [{ userId: payer, amountPaidMinor: total }],
          splits: splits.map((s) => ({ userId: s.userId, amountOwedMinor: s.amountOwedMinor })),
        };
      });

      let ledger = calculateTripLedger(members, expenses, []);
      expect(sum(ledger.balances.map((b) => b.netBalanceMinor))).toBe(0);

      // Applying every suggested transfer as a settlement must zero all balances.
      const settlements = ledger.suggestedTransfers.map((t, i) => ({
        id: `s${i}`, fromUserId: t.fromUserId, toUserId: t.toUserId,
        amountMinor: t.amountMinor, status: "COMPLETED" as const,
      }));
      ledger = calculateTripLedger(members, expenses, settlements);
      for (const b of ledger.balances) expect(b.netBalanceMinor).toBe(0);
      expect(ledger.suggestedTransfers).toHaveLength(0);
    }
  });

  it("simplifyDebts uses at most (non-zero members - 1) transfers", () => {
    const r = rng(99);
    for (let n = 0; n < 1000; n++) {
      const count = int(r, 2, 10);
      const nets = Array.from({ length: count - 1 }, () => int(r, -50_000, 50_000));
      nets.push(-sum(nets));
      const transfers = simplifyDebts(nets.map((netBalanceMinor, i) => ({ userId: `u${i}`, netBalanceMinor })));
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nets.filter((x) => x !== 0).length - 1));
    }
  });
});
