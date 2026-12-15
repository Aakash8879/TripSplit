import type { TripWithLedger } from "@/lib/services/trip-ledger";
import { tripLengthInDays } from "@/lib/trip-days";

export const FILM_FPS = 30;
export const FILM_WIDTH = 1080;
export const FILM_HEIGHT = 1350;

const MAX_STOPS = 6;
const MAX_CATEGORIES = 4;
const MAX_TRANSFERS = 4;

export const FILM_SCENES = {
  title: 100,
  /** Each expense sign that the car drives past */
  stop: 48,
  stopsTail: 34,
  categories: 120,
  topPayer: 95,
  settle: 150,
} as const;

// A type alias, not an interface: Remotion needs props assignable to Record<string, unknown>
export type TripFilmData = {
  tripName: string;
  destination: string;
  currency: string;
  days: number;
  people: number;
  expenseCount: number;
  totalMinor: number;
  stops: {
    title: string;
    category: string;
    amountMinor: number;
    /** Everything spent up to and including this stop */
    runningMinor: number;
  }[];
  categories: { category: string; amountMinor: number; share: number }[];
  topPayer: { name: string; amountMinor: number } | null;
  transfers: { from: string; to: string; amountMinor: number }[];
  moreTransfers: number;
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Turns a trip into the story the film tells. Returns null when nothing was spent. */
export function buildTripFilm(data: TripWithLedger): TripFilmData | null {
  const { trip, ledger, expenses } = data;
  if (expenses.length === 0) return null;

  const chronological = [...expenses].sort(
    (a, b) =>
      new Date(a.expenseDate).getTime() - new Date(b.expenseDate).getTime() ||
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  // Show the biggest expenses, but drive past them in the order they happened
  const biggest = new Set(
    [...chronological]
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .slice(0, MAX_STOPS)
      .map((e) => e.id),
  );
  let running = 0;
  const stops: TripFilmData["stops"] = [];
  for (const e of chronological) {
    running += e.amountMinor;
    if (biggest.has(e.id)) {
      stops.push({
        title: e.title,
        category: e.category,
        amountMinor: e.amountMinor,
        runningMinor: running,
      });
    }
  }

  const byCategory = new Map<string, number>();
  for (const e of expenses) {
    byCategory.set(
      e.category,
      (byCategory.get(e.category) ?? 0) + e.amountMinor,
    );
  }
  const categories = Array.from(byCategory, ([category, amountMinor]) => ({
    category,
    amountMinor,
    share: running > 0 ? amountMinor / running : 0,
  }))
    .sort((a, b) => b.amountMinor - a.amountMinor)
    .slice(0, MAX_CATEGORIES);

  const top = ledger.balances.reduce<
    (typeof ledger.balances)[number] | undefined
  >(
    (best, b) => (!best || b.totalPaidMinor > best.totalPaidMinor ? b : best),
    undefined,
  );

  const names = new Map(
    ledger.balances.map((b) => [b.userId, firstName(b.name)]),
  );

  return {
    tripName: trip.name,
    destination: trip.destination,
    currency: trip.currency,
    days: tripLengthInDays(trip.startDate, trip.endDate),
    people: ledger.balances.length,
    expenseCount: expenses.length,
    totalMinor: running,
    stops,
    categories,
    topPayer:
      top && top.totalPaidMinor > 0
        ? { name: firstName(top.name), amountMinor: top.totalPaidMinor }
        : null,
    transfers: ledger.suggestedTransfers.slice(0, MAX_TRANSFERS).map((t) => ({
      from: names.get(t.fromUserId) ?? "Friend",
      to: names.get(t.toUserId) ?? "Friend",
      amountMinor: t.amountMinor,
    })),
    moreTransfers: Math.max(
      0,
      ledger.suggestedTransfers.length - MAX_TRANSFERS,
    ),
  };
}

export function stopsSceneLength(film: TripFilmData): number {
  return film.stops.length * FILM_SCENES.stop + FILM_SCENES.stopsTail;
}

export function filmLength(film: TripFilmData): number {
  return (
    FILM_SCENES.title +
    stopsSceneLength(film) +
    FILM_SCENES.categories +
    (film.topPayer ? FILM_SCENES.topPayer : 0) +
    FILM_SCENES.settle
  );
}
