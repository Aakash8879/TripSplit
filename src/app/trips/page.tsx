import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { TripsSkeleton } from "@/components/layout/page-skeletons";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import { TripsView } from "@/components/trips/trips-view";

async function TripsContent({ userId }: { userId: string }) {
  const summary = await getUserDashboardSummary(userId);
  return <TripsView trips={summary.trips} />;
}

export default function TripsPage() {
  return (
    <AuthenticatedShell fallback={<TripsSkeleton />}>
      {(user) => <TripsContent userId={user.id} />}
    </AuthenticatedShell>
  );
}
