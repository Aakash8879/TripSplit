const DAY_MS = 86_400_000;

// Trip and expense dates are calendar days stored at midnight UTC
function utcDay(date: Date | string): number {
  return Math.floor(new Date(date).getTime() / DAY_MS);
}

export interface TripDay<T> {
  key: number;
  /** "Day 2", "Before the trip" or "After the trip" */
  label: string;
  /** "Sat, 12 Dec" */
  dateLabel: string;
  totalMinor: number;
  expenses: T[];
}

/** Groups expenses by calendar day, keeping the order they arrive in. */
export function groupByTripDay<
  T extends { expenseDate: Date | string; amountMinor: number },
>(
  expenses: T[],
  startDate: Date | string,
  endDate: Date | string,
): TripDay<T>[] {
  const start = utcDay(startDate);
  const end = utcDay(endDate);
  const days = new Map<number, TripDay<T>>();

  for (const expense of expenses) {
    const key = utcDay(expense.expenseDate);
    let day = days.get(key);
    if (!day) {
      day = {
        key,
        label:
          key < start
            ? "Before the trip"
            : key > end
              ? "After the trip"
              : `Day ${key - start + 1}`,
        dateLabel: new Intl.DateTimeFormat("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }).format(new Date(key * DAY_MS)),
        totalMinor: 0,
        expenses: [],
      };
      days.set(key, day);
    }
    day.expenses.push(expense);
    day.totalMinor += expense.amountMinor;
  }
  return Array.from(days.values());
}

export function tripLengthInDays(
  startDate: Date | string,
  endDate: Date | string,
): number {
  return Math.max(1, utcDay(endDate) - utcDay(startDate) + 1);
}
