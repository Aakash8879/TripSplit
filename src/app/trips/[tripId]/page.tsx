import { notFound } from "next/navigation";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { TripDetailSkeleton } from "@/components/layout/page-skeletons";
import { getTripWithLedger } from "@/lib/services/trip-ledger";
import { TripDetailView } from "@/components/trips/trip-detail-view";

async function TripDetailContent({
  params,
  userId,
}: {
  params: Promise<{ tripId: string }>;
  userId: string;
}) {
  const { tripId } = await params;

  const data = await getTripWithLedger(tripId, userId);
  if (!data) {
    notFound();
  }

  return <TripDetailView data={data} currentUserId={userId} />;
}

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  return (
    <AuthenticatedShell fallback={<TripDetailSkeleton />}>
      {(user) => <TripDetailContent params={params} userId={user.id} />}
    </AuthenticatedShell>
  );
}
