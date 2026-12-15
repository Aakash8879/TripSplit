import { notFound } from "next/navigation";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { requireTripMember } from "@/lib/auth";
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

  try {
    await requireTripMember(tripId, userId);
  } catch {
    notFound();
  }

  const data = await getTripWithLedger(tripId);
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
    <AuthenticatedShell>
      {(user) => <TripDetailContent params={params} userId={user.id} />}
    </AuthenticatedShell>
  );
}
