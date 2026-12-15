import { prisma } from "@/lib/prisma";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import {
  SettlementsView,
  type SettlementHistoryItem,
} from "@/components/settlements/settlements-view";

async function SettlementsContent({ userId }: { userId: string }) {
  const summary = await getUserDashboardSummary(userId);

  const tripIds = summary.trips.map((t) => t.id);
  const rawSettlements = tripIds.length
    ? await prisma.settlement.findMany({
        where: { tripId: { in: tripIds } },
        include: {
          trip: { select: { name: true } },
          fromUser: { select: { id: true, name: true, avatarUrl: true } },
          toUser: { select: { id: true, name: true, avatarUrl: true } },
        },
        orderBy: { settledAt: "desc" },
        take: 40,
      })
    : [];

  const ownedTripIds = new Set(
    summary.trips.filter((t) => t.isOwner).map((t) => t.id)
  );

  const history: SettlementHistoryItem[] = rawSettlements.map((s) => ({
    canReverse: ownedTripIds.has(s.tripId),
    id: s.id,
    tripId: s.tripId,
    tripName: s.trip.name,
    amountMinor: s.amountMinor,
    currency: s.currency,
    status: s.status,
    note: s.note,
    settledAt: s.settledAt,
    fromUser: s.fromUser,
    toUser: s.toUser,
  }));

  return (
    <SettlementsView
      outstandingTransfers={summary.outstandingTransfers}
      history={history}
    />
  );
}

export default function SettlementsPage() {
  return (
    <AuthenticatedShell>
      {(user) => <SettlementsContent userId={user.id} />}
    </AuthenticatedShell>
  );
}
