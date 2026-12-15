import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { ResetOnVisit } from "@/components/layout/reset-on-visit";
import { TripsSkeleton } from "@/components/layout/page-skeletons";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import { TripsView } from "@/components/trips/trips-view";

type TripsSearchParams = Promise<{ new?: string }>;

async function TripsContent({
  userId,
  searchParams,
}: {
  userId: string;
  searchParams: TripsSearchParams;
}) {
  const [summary, params] = await Promise.all([
    getUserDashboardSummary(userId),
    searchParams,
  ]);
  return (
    <ResetOnVisit>
      <TripsView trips={summary.trips} startCreating={params.new === "1"} />
    </ResetOnVisit>
  );
}

export default function TripsPage({
  searchParams,
}: {
  searchParams: TripsSearchParams;
}) {
  return (
    <AuthenticatedShell fallback={<TripsSkeleton />}>
      {(user) => <TripsContent userId={user.id} searchParams={searchParams} />}
    </AuthenticatedShell>
  );
}
