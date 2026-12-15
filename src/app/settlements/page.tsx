import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { SettlementsSkeleton } from "@/components/layout/page-skeletons";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import { SettlementsView } from "@/components/settlements/settlements-view";

async function SettlementsContent({ userId }: { userId: string }) {
  const summary = await getUserDashboardSummary(userId);

  return (
    <SettlementsView
      currentUserId={userId}
      outstandingTransfers={summary.outstandingTransfers}
      history={summary.recentSettlements}
    />
  );
}

export default function SettlementsPage() {
  return (
    <AuthenticatedShell fallback={<SettlementsSkeleton />}>
      {(user) => <SettlementsContent userId={user.id} />}
    </AuthenticatedShell>
  );
}
