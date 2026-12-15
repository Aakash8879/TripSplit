import Link from "next/link";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { BalancesSkeleton } from "@/components/layout/page-skeletons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getUserDashboardSummary,
  type CurrencyTotals,
  type UserDashboardSummary,
} from "@/lib/services/trip-ledger";
import { cn, formatMinorCurrency } from "@/lib/utils";

async function BalancesContent({ userId }: { userId: string }) {
  const summary = await getUserDashboardSummary(userId);
  const totals = summary.totalsByCurrency;

  return (
    <div className="space-y-7">
      <PageHeader
        title="Balances"
        description="What you paid, what was really yours, and who makes up the difference."
      />

      {summary.totalTrips === 0 ? (
        <EmptyState
          title="No balances yet"
          description="Start or join a trip and add an expense. Balances show up here."
          action={
            <Button asChild>
              <Link href="/trips">Go to trips</Link>
            </Button>
          }
        />
      ) : (
        <>
          {totals.map((t) => (
            <ShareComparison key={t.currency} totals={t} />
          ))}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <PeopleCard
              title="They pay you"
              emptyText="Nobody owes you anything."
              people={summary.perFriendNet.filter((p) => p.netMinor > 0)}
              totals={totals
                .filter((t) => t.owedToMeMinor > 0)
                .map((t) => formatMinorCurrency(t.owedToMeMinor, t.currency))}
              tone="positive"
            />
            <PeopleCard
              title="You pay them"
              emptyText="You don't owe anyone."
              people={summary.perFriendNet.filter((p) => p.netMinor < 0)}
              totals={totals
                .filter((t) => t.iOweMinor > 0)
                .map((t) => formatMinorCurrency(t.iOweMinor, t.currency))}
              tone="negative"
            />
          </div>
        </>
      )}
    </div>
  );
}

/** Two lanes to scale: what you paid against what your share was. */
function ShareComparison({ totals }: { totals: CurrencyTotals }) {
  const max = Math.max(totals.iPaidMinor, totals.myShareMinor, 1);
  const lanes = [
    { label: "You paid", amount: totals.iPaidMinor, className: "bg-road" },
    {
      label: "Your share",
      amount: totals.myShareMinor,
      className: "bg-primary",
    },
  ];
  return (
    <Card>
      <CardContent className="space-y-5 pt-5">
        {lanes.map((lane) => (
          <div key={lane.label}>
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{lane.label}</span>
              <span className="text-2xl font-extrabold tabular-nums">
                {formatMinorCurrency(lane.amount, totals.currency)}
              </span>
            </div>
            <div className="mt-1.5 h-4 rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full", lane.className)}
                style={{ width: `${(lane.amount / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function PeopleCard({
  title,
  emptyText,
  people,
  totals,
  tone,
}: {
  title: string;
  emptyText: string;
  people: UserDashboardSummary["perFriendNet"];
  totals: string[];
  tone: "positive" | "negative";
}) {
  const toneClass = tone === "positive" ? "text-positive" : "text-negative";
  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between">
        <CardTitle>{title}</CardTitle>
        {totals.length > 0 && (
          <span
            className={cn("text-lg font-extrabold tabular-nums", toneClass)}
          >
            {totals.join(" + ")}
          </span>
        )}
      </CardHeader>
      <CardContent className="px-2 pb-2">
        {people.length === 0 ? (
          <p className="px-3 pb-4 text-muted-foreground">{emptyText}</p>
        ) : (
          <ul>
            {people.map((p) => (
              <li key={`${p.tripId}-${p.userId}`}>
                <Link
                  href={`/trips/${p.tripId}`}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Avatar name={p.name} avatarUrl={p.avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {p.tripName}
                    </p>
                  </div>
                  <span className={cn("font-bold tabular-nums", toneClass)}>
                    {formatMinorCurrency(Math.abs(p.netMinor), p.currency)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function BalancesPage() {
  return (
    <AuthenticatedShell fallback={<BalancesSkeleton />}>
      {(user) => <BalancesContent userId={user.id} />}
    </AuthenticatedShell>
  );
}
