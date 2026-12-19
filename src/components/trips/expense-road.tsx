"use client";

import * as React from "react";
import { CheckCircle2, Flag, Pencil, ReceiptText, Trash2 } from "lucide-react";
import { MilestoneIcon } from "@/components/brand/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { getCategoryMeta } from "@/lib/categories";
import { formatFxRate } from "@/lib/fx";
import { groupByTripDay } from "@/lib/trip-days";
import { cn, formatMinorCurrency } from "@/lib/utils";
import type { TripWithLedger } from "@/lib/services/trip-ledger";

type TripExpense = TripWithLedger["expenses"][number];

const SPLIT_LABELS: Record<string, string> = {
  EQUAL: "split equally",
  EXACT: "split by exact amounts",
  PERCENTAGE: "split by percentage",
  UNEQUAL: "custom split",
  SHARES: "split by shares",
  ITEMIZED: "itemized split",
};

/** The trip's expenses day by day, newest first, along a stretch of road. */
export function ExpenseRoad({
  expenses,
  trip,
  currentUserId,
  canDelete,
  onEdit,
  onDelete,
  onViewReceipt,
  onFlag,
  onResolveFlag,
}: {
  expenses: TripExpense[];
  trip: TripWithLedger["trip"];
  currentUserId: string;
  canDelete: boolean;
  onEdit: (expense: TripExpense) => void;
  onDelete: (expenseId: string) => void;
  onViewReceipt?: (expense: TripExpense) => void;
  onFlag?: (expense: TripExpense) => void;
  onResolveFlag?: (expenseId: string) => void;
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

            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {day.expenses.map((exp) => (
                <li
                  key={exp.id}
                  className={cn(
                    "space-y-2.5 p-3.5 sm:px-4",
                    exp.isFlagged && "border-l-4 border-l-warning bg-warning/5",
                    !initialIds.has(exp.id) && "animate-drive-in",
                  )}
                >
                  <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                    <CategoryIcon category={exp.category} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words font-bold leading-snug">
                          {exp.title}
                          <span className="sr-only">
                            , {getCategoryMeta(exp.category).label}
                          </span>
                        </p>
                        {exp.isFlagged && (
                          <Badge variant="warning" className="gap-1 text-xs">
                            <Flag className="h-3 w-3" aria-hidden="true" />
                            Flagged
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm leading-snug text-muted-foreground">
                        {describePayers(exp, currentUserId)},{" "}
                        {exp.participants.length === 1
                          ? `for ${nameOf(exp.participants[0], currentUserId)}`
                          : `${SPLIT_LABELS[exp.splitMethod] ?? "split"} between ${exp.participants.length}`}
                        {exp.items.length > 0
                          ? ` · ${exp.items.length} ${exp.items.length === 1 ? "item" : "items"}`
                          : ""}
                      </p>
                      {exp.description && (
                        <p className="mt-1 break-words text-sm">
                          {exp.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-x-1 sm:flex-row sm:items-center">
                      <div className="text-right">
                        <span className="block text-lg font-extrabold tabular-nums">
                          {formatMinorCurrency(exp.amountMinor, exp.currency)}
                        </span>
                        {exp.originalCurrency && exp.originalAmountMinor ? (
                          <span className="block text-xs font-medium tabular-nums text-muted-foreground">
                            {formatMinorCurrency(
                              exp.originalAmountMinor,
                              exp.originalCurrency,
                            )}
                            {exp.fxRateMicros
                              ? ` @ ${formatFxRate(exp.fxRateMicros)}`
                              : ""}
                          </span>
                        ) : null}
                      </div>
                      <div className="-mr-2 flex items-center">
                        {exp.receiptUrl && onViewReceipt && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`View receipt for ${exp.title}`}
                            title="View receipt"
                            onClick={() => onViewReceipt(exp)}
                          >
                            <ReceiptText className="h-4 w-4 text-sign" />
                          </Button>
                        )}
                        {!exp.isFlagged && onFlag && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Flag ${exp.title} for review`}
                            title="Flag for review"
                            onClick={() => onFlag(exp)}
                          >
                            <Flag className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        )}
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
                  </div>

                  {exp.isFlagged && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/35 bg-warning/10 px-3 py-2 text-xs">
                      <p className="min-w-0 flex-1 font-medium">
                        <span className="font-bold">
                          Flagged
                          {exp.flaggedBy
                            ? ` by ${exp.flaggedBy.id === currentUserId ? "you" : exp.flaggedBy.name}`
                            : ""}
                          :
                        </span>{" "}
                        {exp.flagReason || "Needs review"}
                      </p>
                      {onResolveFlag && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onResolveFlag(exp.id)}
                          className="h-7 gap-1 px-2.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                          Resolve
                        </Button>
                      )}
                    </div>
                  )}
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
  if (exp.payers.length === 0) return "Paid";
  if (exp.payers.length === 1) {
    const only = exp.payers[0];
    return `${only.userId === currentUserId ? "You" : only.user.name} paid`;
  }
  const names = exp.payers.map((p) =>
    p.userId === currentUserId ? "you" : p.user.name,
  );
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} paid`;
}
