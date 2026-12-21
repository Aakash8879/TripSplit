"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Pencil,
  ReceiptText,
  Trash2,
} from "lucide-react";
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
  readOnly = false,
  onEdit,
  onDelete,
  onViewReceipt,
  onFlag,
  onResolveFlag,
}: {
  expenses: TripExpense[];
  trip: TripWithLedger["trip"];
  currentUserId: string;
  canDelete: boolean | ((expense: TripExpense) => boolean);
  readOnly?: boolean;
  onEdit: (expense: TripExpense) => void;
  onDelete: (expenseId: string) => void;
  onViewReceipt?: (expense: TripExpense) => void;
  onFlag?: (expense: TripExpense) => void;
  onResolveFlag?: (expenseId: string) => void;
}) {
  const days = groupByTripDay(expenses, trip.startDate, trip.endDate);
  // Whatever was here on first render stays still; later arrivals drive in
  const [initialIds] = React.useState(() => new Set(expenses.map((e) => e.id)));
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(
    () => new Set(),
  );

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="relative pl-9 sm:pl-16">
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 flex w-6 justify-center rounded-full bg-road sm:w-9"
      >
        <span className="lane-y my-4 w-[3px] text-white/80" />
      </div>

      <ol className="space-y-8 py-4">
        {days.map((day) => (
          <li key={day.key}>
            <div className="relative mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <MilestoneIcon className="absolute -left-[2.2rem] -top-0.5 h-7 sm:-left-[3.8rem] sm:-top-1 sm:h-9" />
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
              {day.expenses.map((exp) => {
                const allowDelete =
                  typeof canDelete === "function" ? canDelete(exp) : canDelete;
                const expanded = expandedIds.has(exp.id);
                const memberNameById = new Map<string, string>();
                for (const s of exp.splits) {
                  memberNameById.set(
                    s.userId,
                    s.userId === currentUserId ? "You" : s.user.name,
                  );
                }
                const displayCurrency = exp.originalCurrency ?? exp.currency;

                return (
                  <li
                    key={exp.id}
                    className={cn(
                      "space-y-2.5 p-3.5 sm:px-4",
                      exp.isFlagged &&
                        "border-l-4 border-l-warning bg-warning/5",
                      !initialIds.has(exp.id) && "animate-drive-in",
                    )}
                  >
                    <div className="flex flex-wrap items-start gap-x-2.5 gap-y-2 sm:flex-nowrap sm:items-center sm:gap-x-4">
                      <CategoryIcon
                        category={exp.category}
                        className="h-9 w-9 shrink-0 sm:h-10 sm:w-10"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleExpanded(exp.id)}
                            aria-expanded={expanded}
                            className="cursor-pointer break-words text-left font-bold leading-snug hover:underline underline-offset-4"
                          >
                            {exp.title}
                            <span className="sr-only">
                              , {getCategoryMeta(exp.category).label}
                            </span>
                          </button>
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
                      <div className="shrink-0 text-right">
                        <span className="block text-base font-extrabold tabular-nums sm:text-lg">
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
                      <div
                        className={cn(
                          "-mr-2 flex items-center",
                          // Phones show only the arrow until the row is opened
                          expanded &&
                            "max-sm:w-full max-sm:justify-end max-sm:border-t max-sm:border-border/60 max-sm:pt-1.5",
                        )}
                      >
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${expanded ? "Hide" : "Show"} breakdown for ${exp.title}`}
                          title={expanded ? "Hide breakdown" : "Show breakdown"}
                          onClick={() => toggleExpanded(exp.id)}
                        >
                          {expanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </Button>
                        {exp.receiptUrl && onViewReceipt && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className={cn(!expanded && "max-sm:hidden")}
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
                            className={cn(!expanded && "max-sm:hidden")}
                            aria-label={`Flag ${exp.title} for review`}
                            title="Flag for review"
                            onClick={() => onFlag(exp)}
                          >
                            <Flag className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        )}
                        {!readOnly && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className={cn(!expanded && "max-sm:hidden")}
                            aria-label={`Edit ${exp.title}`}
                            onClick={() => onEdit(exp)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {!readOnly && allowDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className={cn(!expanded && "max-sm:hidden")}
                            aria-label={`Delete ${exp.title}`}
                            onClick={() => onDelete(exp.id)}
                          >
                            <Trash2 className="h-4 w-4 text-negative" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {expanded && (
                      <div className="space-y-3 rounded-xl border border-border bg-muted/45 p-3 text-xs">
                        {exp.payers.length > 1 && (
                          <div>
                            <p className="mb-1 font-bold text-muted-foreground">
                              Paid by
                            </p>
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                              {exp.payers.map((p) => (
                                <span key={p.userId} className="tabular-nums">
                                  <span className="font-semibold">
                                    {p.userId === currentUserId
                                      ? "You"
                                      : p.user.name}
                                  </span>
                                  :{" "}
                                  {formatMinorCurrency(
                                    p.amountPaidMinor,
                                    exp.currency,
                                  )}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {exp.items.length > 0 && (
                          <div>
                            <p className="mb-1 font-bold text-muted-foreground">
                              Bill items ({displayCurrency})
                            </p>
                            <ul className="space-y-1">
                              {exp.items.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-baseline justify-between gap-3"
                                >
                                  <span className="min-w-0 truncate">
                                    <span className="font-semibold">
                                      {item.name}
                                    </span>{" "}
                                    <span className="text-muted-foreground">
                                      (
                                      {item.assignees
                                        .map(
                                          (a) =>
                                            memberNameById.get(a.userId) ??
                                            "Friend",
                                        )
                                        .join(", ")}
                                      )
                                    </span>
                                  </span>
                                  <span className="shrink-0 font-bold tabular-nums">
                                    {formatMinorCurrency(
                                      item.amountMinor,
                                      displayCurrency,
                                    )}
                                  </span>
                                </li>
                              ))}
                              {exp.taxMinor > 0 && (
                                <li className="flex justify-between text-muted-foreground">
                                  <span>Tax / Tip</span>
                                  <span className="tabular-nums">
                                    +
                                    {formatMinorCurrency(
                                      exp.taxMinor,
                                      displayCurrency,
                                    )}
                                  </span>
                                </li>
                              )}
                              {exp.discountMinor > 0 && (
                                <li className="flex justify-between text-positive">
                                  <span>Discount</span>
                                  <span className="tabular-nums">
                                    −
                                    {formatMinorCurrency(
                                      exp.discountMinor,
                                      displayCurrency,
                                    )}
                                  </span>
                                </li>
                              )}
                            </ul>
                          </div>
                        )}

                        <div>
                          <p className="mb-1 font-bold text-muted-foreground">
                            Split breakdown
                          </p>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
                            {exp.splits.map((s) => (
                              <div
                                key={s.userId}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="truncate">
                                  {s.userId === currentUserId
                                    ? "You"
                                    : s.user.name}
                                  {s.shareWeightUnits
                                    ? ` (${s.shareWeightUnits / 100}x)`
                                    : s.percentageBps !== null
                                      ? ` (${s.percentageBps / 100}%)`
                                      : ""}
                                </span>
                                <span className="font-bold tabular-nums">
                                  {formatMinorCurrency(
                                    s.amountOwedMinor,
                                    exp.currency,
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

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
                );
              })}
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
