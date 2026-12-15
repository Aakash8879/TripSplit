"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { BalanceSign } from "@/components/dashboard/balance-sign";
import { CategoryBars } from "@/components/dashboard/category-bars";
import {
  SettleDialog,
  type SettleDialogTarget,
} from "@/components/settlements/settle-dialog";
import { TransferRow } from "@/components/settlements/transfer-row";
import { TripMilestone } from "@/components/trips/trip-milestone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { PageHeader } from "@/components/ui/page-header";
import { formatMinorCurrency, formatShortDate } from "@/lib/utils";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

export function DashboardView({
  userId,
  userName,
  summary,
}: {
  userId: string;
  userName: string;
  summary: UserDashboardSummary;
}) {
  const [settleTarget, setSettleTarget] =
    React.useState<SettleDialogTarget | null>(null);

  const hasTrips = summary.trips.length > 0;
  const hasExpenses = summary.recentExpenses.length > 0;
  // Active trips first; archived ones only fill the gaps
  const trips = [...summary.trips]
    .sort((a, b) => Number(a.isArchived) - Number(b.isArchived))
    .slice(0, 3);

  // Categories are compared within one currency, so use the most recent one
  const spending = summary.totalsByCurrency.find((t) => t.spentMinor > 0);
  const categories = summary.categoryBreakdown.filter(
    (c) => c.currency === spending?.currency,
  );

  return (
    <div className="space-y-9">
      <div className="space-y-5">
        <PageHeader
          title={`Hi, ${userName.split(" ")[0]}`}
          action={
            summary.activeTripsCount > 0 && (
              <Button asChild size="lg" className="max-lg:hidden">
                <Link href="/expenses/new">
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  Add expense
                </Link>
              </Button>
            )
          }
        />
        <BalanceSign
          totals={summary.totalsByCurrency}
          people={summary.perFriendNet}
          hasTrips={hasTrips}
        />
      </div>

      {hasTrips && (
        <section aria-labelledby="trips-heading">
          <div className="mb-4 flex items-baseline justify-between">
            <h2
              id="trips-heading"
              className="text-xl font-extrabold tracking-tight"
            >
              Your trips
            </h2>
            <MoreLink href="/trips">All trips</MoreLink>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => (
              <TripMilestone key={trip.id} trip={trip} />
            ))}
          </div>
        </section>
      )}

      {hasExpenses && (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Latest expenses</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-2">
              <ul>
                {summary.recentExpenses.slice(0, 6).map((exp) => (
                  <li key={exp.id}>
                    <Link
                      href={`/trips/${exp.tripId}`}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <CategoryIcon category={exp.category} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{exp.title}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          {exp.paidByNames.join(", ")} paid,{" "}
                          {formatShortDate(exp.expenseDate)}
                        </p>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums">
                        {formatMinorCurrency(exp.amountMinor, exp.currency)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <div className="space-y-6">
            {summary.outstandingTransfers.length > 0 && (
              <Card>
                <CardHeader className="flex-row items-baseline justify-between">
                  <CardTitle>To settle</CardTitle>
                  <MoreLink href="/settlements">See all</MoreLink>
                </CardHeader>
                <CardContent className="divide-y divide-border">
                  {summary.outstandingTransfers.slice(0, 4).map((item) => (
                    <TransferRow
                      key={`${item.tripId}-${item.fromUser.id}-${item.toUser.id}`}
                      from={item.fromUser}
                      to={item.toUser}
                      currentUserId={userId}
                      amountMinor={item.transfer.amountMinor}
                      currency={item.currency}
                      detail={item.tripName}
                      onSettle={() =>
                        setSettleTarget({
                          tripId: item.tripId,
                          tripName: item.tripName,
                          currency: item.currency,
                          fromUser: item.fromUser,
                          toUser: item.toUser,
                          suggestedAmountMinor: item.transfer.amountMinor,
                        })
                      }
                    />
                  ))}
                </CardContent>
              </Card>
            )}

            {spending && categories.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Where the money went</CardTitle>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    Everyone together spent{" "}
                    {formatMinorCurrency(
                      spending.spentMinor,
                      spending.currency,
                    )}
                    {summary.totalsByCurrency.length > 1 &&
                      ` on ${spending.currency} trips`}
                  </p>
                </CardHeader>
                <CardContent>
                  <CategoryBars
                    data={categories}
                    currency={spending.currency}
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <SettleDialog
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
      />
    </div>
  );
}

function MoreLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-sm font-bold text-sign underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}
