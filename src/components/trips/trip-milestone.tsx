import * as React from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { BalanceText } from "@/components/ui/money";
import { Milestone } from "@/components/trips/milestone";
import { cn, formatDateRange, formatMinorCurrency } from "@/lib/utils";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

/** Trip card. The whole stone opens the trip; `action` sits above that link. */
export function TripMilestone({
  trip,
  action,
}: {
  trip: UserDashboardSummary["trips"][number];
  action?: React.ReactNode;
}) {
  const extraMembers = trip.memberCount - 4;

  return (
    <Milestone
      muted={trip.isArchived}
      cap={formatDateRange(trip.startDate, trip.endDate)}
      className="h-full transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-lg"
    >
      <div className="flex flex-1 flex-col px-4 pb-4 pt-5 sm:px-5">
        <h3 className="text-2xl font-extrabold leading-tight tracking-tight">
          <Link
            href={`/trips/${trip.id}`}
            className="-mt-1.5 line-clamp-2 break-words pt-1.5 after:absolute after:inset-0 focus:outline-none"
          >
            {trip.name}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {trip.destination}
        </p>

        <BalanceText
          amountMinor={trip.myNetBalanceMinor}
          currency={trip.currency}
          className="mt-4 block text-xl"
        />

        <div className="mt-auto pt-4">
          <BudgetLane
            spentMinor={trip.totalExpenditureMinor}
            budgetMinor={trip.budgetMinor}
            currency={trip.currency}
          />
        </div>

        <div className="mt-4 flex min-h-9 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center -space-x-1">
            {trip.members.slice(0, 4).map((m) => (
              <Avatar
                key={m.id}
                name={m.name}
                avatarUrl={m.avatarUrl}
                size="xs"
                className="ring-2 ring-card"
              />
            ))}
            {extraMembers > 0 && (
              <span className="pl-2.5 text-sm text-muted-foreground">
                +{extraMembers}
              </span>
            )}
          </div>
          {action && <div className="relative z-10">{action}</div>}
        </div>
      </div>
    </Milestone>
  );
}

/** Spending against the budget, drawn as distance covered along a road. */
export function BudgetLane({
  spentMinor,
  budgetMinor,
  currency,
  className,
}: {
  spentMinor: number;
  budgetMinor: number | null;
  currency: string;
  className?: string;
}) {
  if (!budgetMinor || budgetMinor <= 0) {
    return (
      <p
        className={cn("text-sm tabular-nums text-muted-foreground", className)}
      >
        {formatMinorCurrency(spentMinor, currency)} spent
      </p>
    );
  }
  const percent = Math.round((spentMinor / budgetMinor) * 100);
  const over = spentMinor > budgetMinor;
  return (
    <div className={className}>
      <div className="relative h-3 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            "absolute inset-y-0 left-0 flex items-center overflow-hidden rounded-full",
            over ? "bg-negative" : "bg-road",
          )}
          style={{ width: `${Math.min(100, percent)}%` }}
        >
          <span className="lane-x ml-2 h-0.5 w-full text-white/80" />
        </div>
      </div>
      <p className="mt-1.5 text-sm tabular-nums text-muted-foreground">
        {formatMinorCurrency(spentMinor, currency)} of{" "}
        {formatMinorCurrency(budgetMinor, currency)}{" "}
        {over ? (
          <span className="font-bold text-negative">
            ({formatMinorCurrency(spentMinor - budgetMinor, currency)} over)
          </span>
        ) : (
          `(${percent}%)`
        )}
      </p>
    </div>
  );
}
