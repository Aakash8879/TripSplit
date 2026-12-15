import Link from "next/link";
import { Scale, ArrowDownLeft, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { BalancesSkeleton } from "@/components/layout/page-skeletons";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { cn, formatMinorCurrency } from "@/lib/utils";

async function BalancesContent({ userId }: { userId: string }) {
  const summary = await getUserDashboardSummary(userId);
  const currency = summary.trips[0]?.currency ?? "INR";

  const owedToMe = summary.perFriendNet.filter((item) => item.netMinor > 0);
  const iOwe = summary.perFriendNet.filter((item) => item.netMinor < 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Balances
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Your personal ledger across all active and archived trips.
        </p>
      </div>

      {/* Top 3 Balance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">
              Total Amount I Paid
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatMinorCurrency(summary.totalIPaidMinor, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Out-of-pocket payments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">My Actual Share</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatMinorCurrency(summary.myActualShareMinor, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Your share of expenses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">My Net Balance</p>
            <p
              className={cn(
                "mt-1.5 text-2xl font-semibold tracking-tight tabular-nums",
                summary.myNetBalanceMinor > 0
                  ? "text-emerald-600"
                  : summary.myNetBalanceMinor < 0
                    ? "text-rose-600"
                    : "text-slate-900"
              )}
            >
              {summary.myNetBalanceMinor === 0
                ? "Settled"
                : formatMinorCurrency(summary.myNetBalanceMinor, currency, {
                    showSign: true,
                  })}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {summary.myNetBalanceMinor > 0
                ? "Overall owed to you"
                : summary.myNetBalanceMinor < 0
                  ? "Overall you owe"
                  : "You are all squared up"}
            </p>
          </CardContent>
        </Card>
      </div>

      {summary.totalTrips === 0 ? (
        <EmptyState
          icon={Scale}
          title="No balances yet"
          description="Join or create a trip and add expenses to see your balances."
          action={
            <Link href="/trips">
              <Button>Go to My Trips</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* People who owe me */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                <CardTitle>People Who Owe Me</CardTitle>
              </div>
              <Badge variant="positive" className="tabular-nums">
                {formatMinorCurrency(summary.amountOwedToMeMinor, currency)}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {owedToMe.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center text-xs text-slate-500">
                  <CheckCircle2 className="h-6 w-6 text-slate-300 mb-1.5" />
                  Nobody owes you money right now.
                </div>
              ) : (
                owedToMe.map((item, idx) => (
                  <Link
                    key={`${item.tripId}-${item.userId}-${idx}`}
                    href={`/trips/${item.tripId}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-3 hover:bg-emerald-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={item.name}
                        avatarUrl={item.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {item.tripName}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-emerald-600 tabular-nums shrink-0">
                      +{formatMinorCurrency(item.netMinor, item.currency)}
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* People I owe */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="h-4 w-4 text-rose-600" />
                <CardTitle>People I Owe</CardTitle>
              </div>
              <Badge variant="negative" className="tabular-nums">
                {formatMinorCurrency(summary.amountIOweMinor, currency)}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {iOwe.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center text-xs text-slate-500">
                  <CheckCircle2 className="h-6 w-6 text-slate-300 mb-1.5" />
                  You do not owe anyone right now.
                </div>
              ) : (
                iOwe.map((item, idx) => (
                  <Link
                    key={`${item.tripId}-${item.userId}-${idx}`}
                    href={`/trips/${item.tripId}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50/40 px-4 py-3 hover:bg-rose-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={item.name}
                        avatarUrl={item.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {item.tripName}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-rose-600 tabular-nums shrink-0">
                      {formatMinorCurrency(item.netMinor, item.currency)}
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function BalancesPage() {
  return (
    <AuthenticatedShell fallback={<BalancesSkeleton />}>
      {(user) => <BalancesContent userId={user.id} />}
    </AuthenticatedShell>
  );
}
