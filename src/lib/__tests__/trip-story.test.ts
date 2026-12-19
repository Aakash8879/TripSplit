import { describe, expect, it } from "vitest";
import { calculateTripLedger } from "@/lib/finance/engine";
import type { TripWithLedger } from "@/lib/services/trip-ledger";
import { groupByTripDay, tripLengthInDays } from "@/lib/trip-days";
import { buildTripFilm, filmLength } from "@/lib/trip-film";
import { buildTripSummary, whatsAppShareUrl } from "@/lib/trip-summary";

const day = (d: string) => new Date(`${d}T00:00:00.000Z`);

function makeTrip(
  items: { title: string; amount: number; date: string; category?: string }[],
): TripWithLedger {
  const people = [
    { userId: "a", name: "Asha Rao", username: "asha", avatarUrl: null },
    { userId: "b", name: "Bilal", username: "bilal", avatarUrl: null },
  ];
  const user = (p: (typeof people)[number]) => ({
    id: p.userId,
    name: p.name,
    avatarUrl: null,
  });
  // Asha pays for everything, split in half
  const expenses = items.map((i, n) => ({
    id: `e${n}`,
    title: i.title,
    description: null,
    amountMinor: i.amount,
    currency: "INR",
    originalAmountMinor: null,
    originalCurrency: null,
    fxRateMicros: null,
    category: i.category ?? "FOOD",
    splitMethod: "EQUAL",
    expenseDate: day(i.date),
    receiptUrl: null,
    taxMinor: 0,
    discountMinor: 0,
    isFlagged: false,
    flagReason: null,
    flaggedAt: null,
    flaggedBy: null,
    createdAt: day(i.date),
    createdBy: { id: "a", name: "Asha Rao" },
    payers: [{ userId: "a", amountPaidMinor: i.amount, user: user(people[0]) }],
    participants: people.map((p) => ({ userId: p.userId, user: user(p) })),
    splits: people.map((p) => ({
      userId: p.userId,
      amountOwedMinor: i.amount / 2,
      percentageBps: null,
      shareWeightUnits: null,
      user: user(p),
    })),
    items: [],
  }));
  return {
    trip: {
      id: "t",
      name: "Goa Weekend",
      destination: "Goa",
      description: null,
      startDate: day("2026-12-10"),
      endDate: day("2026-12-12"),
      budgetMinor: null,
      currency: "INR",
      isArchived: false,
      isLocked: false,
      createdById: "a",
      createdAt: day("2026-12-01"),
    },
    ledger: calculateTripLedger(
      people.map((p) => ({ ...p, status: "ACTIVE" as const })),
      expenses.map((e) => ({ ...e, isDeleted: false })),
      [],
    ),
    // The service returns newest first
    expenses: expenses.reverse(),
    presets: [],
    settlements: [],
    activityLogs: [],
  };
}

describe("groupByTripDay", () => {
  it("labels days relative to the trip and totals each one", () => {
    const days = groupByTripDay(
      [
        { expenseDate: day("2026-12-14"), amountMinor: 1 },
        { expenseDate: day("2026-12-12"), amountMinor: 200 },
        { expenseDate: day("2026-12-12"), amountMinor: 300 },
        { expenseDate: day("2026-12-10"), amountMinor: 50 },
        { expenseDate: day("2026-12-01"), amountMinor: 7 },
      ],
      day("2026-12-10"),
      day("2026-12-12"),
    );
    expect(days.map((d) => [d.label, d.totalMinor])).toEqual([
      ["After the trip", 1],
      ["Day 3", 500],
      ["Day 1", 50],
      ["Before the trip", 7],
    ]);
  });

  it("counts both ends of the trip", () => {
    expect(tripLengthInDays(day("2026-12-10"), day("2026-12-12"))).toBe(3);
    expect(tripLengthInDays(day("2026-12-10"), day("2026-12-10"))).toBe(1);
  });
});

describe("buildTripFilm", () => {
  it("has no film for a trip without expenses", () => {
    expect(buildTripFilm(makeTrip([]))).toBeNull();
  });

  it("keeps the six biggest expenses in the order they happened", () => {
    const amounts = [500, 100, 900, 200, 800, 700, 600, 400];
    const film = buildTripFilm(
      makeTrip(
        amounts.map((amount, i) => ({
          title: `#${i}`,
          amount,
          date: `2026-12-${10 + i}`,
        })),
      ),
    )!;
    expect(film.stops.map((s) => s.amountMinor)).toEqual([
      500, 900, 800, 700, 600, 400,
    ]);
    // Running totals include the expenses that were too small to show
    expect(film.stops.at(-1)!.runningMinor).toBe(4200);
    expect(film.totalMinor).toBe(4200);
  });

  it("names who paid most and who settles with whom", () => {
    const film = buildTripFilm(
      makeTrip([
        { title: "Villa", amount: 8000, date: "2026-12-10", category: "HOTEL" },
        { title: "Dinner", amount: 2000, date: "2026-12-11" },
      ]),
    )!;
    expect(film.topPayer).toEqual({ name: "Asha", amountMinor: 10000 });
    expect(film.categories[0]).toMatchObject({ category: "HOTEL", share: 0.8 });
    expect(film.transfers).toEqual([
      { from: "Bilal", to: "Asha", amountMinor: 5000 },
    ]);
    expect(filmLength(film)).toBeGreaterThan(0);
  });
});

describe("trip summary", () => {
  it("lists every transfer in plain words", () => {
    const text = buildTripSummary(
      makeTrip([{ title: "Villa", amount: 240000, date: "2026-12-10" }]),
    );
    expect(text).toContain("Total spent: ₹2,400");
    expect(text).toContain("• Bilal pays Asha Rao ₹1,200");
  });

  it("says so when there is nothing to settle", () => {
    expect(buildTripSummary(makeTrip([]))).toContain("Everyone is settled up.");
  });

  it("encodes the text for WhatsApp", () => {
    expect(whatsAppShareUrl("a & b\n₹5")).toBe(
      "https://wa.me/?text=a%20%26%20b%0A%E2%82%B95",
    );
  });
});
