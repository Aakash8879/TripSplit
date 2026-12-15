import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import { DashboardView } from "@/components/dashboard/dashboard-view";

async function DashboardContent({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const summary = await getUserDashboardSummary(userId);
  return (
    <DashboardView userId={userId} userName={userName} summary={summary} />
  );
}

export default function DashboardPage() {
  return (
    <AuthenticatedShell>
      {(user) => <DashboardContent userId={user.id} userName={user.name} />}
    </AuthenticatedShell>
  );
}
