import { notFound } from "next/navigation";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { TripDetailSkeleton } from "@/components/layout/page-skeletons";
import { getTripWithLedger } from "@/lib/services/trip-ledger";
import { TripDetailView } from "@/components/trips/trip-detail-view";

const VALID_TABS = new Set([
  "expenses",
  "balances",
  "settlements",
  "members",
  "activity",
]);

async function TripDetailContent({
  params,
  searchParams,
  userId,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<{ tab?: string }>;
  userId: string;
}) {
  const [{ tripId }, resolvedSearch] = await Promise.all([params, searchParams]);
  const rawTab = resolvedSearch?.tab;
  const initialTab =
    rawTab && VALID_TABS.has(rawTab)
      ? (rawTab as "expenses" | "balances" | "settlements" | "members" | "activity")
      : "expenses";

  const data = await getTripWithLedger(tripId, userId);
  if (!data) {
    notFound();
  }

  return (
    <TripDetailView
      data={data}
      currentUserId={userId}
      initialTab={initialTab}
    />
  );
}

export default function TripDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <AuthenticatedShell fallback={<TripDetailSkeleton />}>
      {(user) => (
        <TripDetailContent
          params={params}
          searchParams={searchParams}
          userId={user.id}
        />
      )}
    </AuthenticatedShell>
  );
}
