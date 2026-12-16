"use client";

import * as React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { MilestoneIcon } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { getCategoryMeta } from "@/lib/categories";
import { groupByTripDay } from "@/lib/trip-days";
import { cn, formatMinorCurrency } from "@/lib/utils";
import type { TripWithLedger } from "@/lib/services/trip-ledger";

type TripExpense = TripWithLedger["expenses"][number];

const SPLIT_LABELS: Record<string, string> = {
  EQUAL: "split equally",
  EXACT: "split by exact amounts",
  PERCENTAGE: "split by percentage",
  UNEQUAL: "custom split",
};

/** The trip's expenses day by day, newest first, along a stretch of road. */
export function ExpenseRoad({
  expenses,
  trip,
  currentUserId,
  canDelete,
  onEdit,
  onDelete,
}: {
  expenses: TripExpense[];
  trip: TripWithLedger["trip"];
  currentUserId: string;
  canDelete: boolean;
  onEdit: (expense: TripExpense) => void;
  onDelete: (expenseId: string) => void;
}) {
  const days = groupByTripDay(expenses, trip.startDate, trip.endDate);
  // Whatever was here on first render stays still; later arrivals drive in
  const [initialIds] = React.useState(() => new Set(expenses.map((e) => e.id)));

  return (
    <div className="relative pl-11 sm:pl-16">
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 flex w-7 justify-center rounded-full bg-road sm:w-9"
      >
        <span className="lane-y my-4 w-[3px] text-white/80" />
      </div>

      <ol className="space-y-8 py-4">
        {days.map((day) => (
          <li key={day.key}>
            <div className="relative mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <MilestoneIcon className="absolute -left-[2.7rem] -top-1 h-8 sm:-left-[3.8rem] sm:h-9" />
              <h3 className="text-xl font-extrabold tracking-tight">
                {day.label}{" "}
                <span className="text-base font-medium tracking-normal text-muted-foreground">
                  {day.dateLabel}
                </span>
              </h3>
              <p className="font-bold tabular-nums text-muted-foreground">
                {formatMinorCurrency(day.totalMinor, trip.currency)}
              </p>
            </div>

            <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
              {day.expenses.map((exp) => (
                <li
                  key={exp.id}
                  className={cn(
                    "flex items-start gap-3 p-3.5 sm:items-center sm:gap-4 sm:px-4",
                    !initialIds.has(exp.id) && "animate-drive-in",
                  )}
                >
                  <CategoryIcon category={exp.category} />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold leading-snug">
                      {exp.title}
                      <span className="sr-only">
                        , {getCategoryMeta(exp.category).label}
                      </span>
                    </p>
                    <p className="text-sm leading-snug text-muted-foreground">
                      {describePayers(exp, currentUserId)},{" "}
                      {exp.participants.length === 1
                        ? `for ${nameOf(exp.participants[0], currentUserId)}`
                        : `${SPLIT_LABELS[exp.splitMethod] ?? "split"} between ${exp.participants.length}`}
                    </p>
                    {exp.description && (
                      <p className="mt-1 break-words text-sm">
                        {exp.description}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-x-2 sm:flex-row sm:items-center">
                    <span className="text-lg font-extrabold tabular-nums">
                      {formatMinorCurrency(exp.amountMinor, exp.currency)}
                    </span>
                    <div className="-mr-2 flex">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${exp.title}`}
                        onClick={() => onEdit(exp)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${exp.title}`}
                          onClick={() => onDelete(exp.id)}
                        >
                          <Trash2 className="h-4 w-4 text-negative" />
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

function nameOf(
  person: { userId: string; user: { name: string } },
  currentUserId: string,
): string {
  return person.userId === currentUserId ? "you" : person.user.name;
}

function describePayers(exp: TripExpense, currentUserId: string): string {
  const text = exp.payers
    .map((p) =>
      exp.payers.length > 1
        ? `${nameOf(p, currentUserId)} (${formatMinorCurrency(p.amountPaidMinor, exp.currency)})`
        : nameOf(p, currentUserId),
    )
    .join(" and ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} paid`;
}
