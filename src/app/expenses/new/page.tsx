import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { NewExpenseSkeleton } from "@/components/layout/page-skeletons";
import {
  ExpenseForm,
  type ExpenseFormTripOption,
} from "@/components/expenses/expense-form";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

async function NewExpenseContent({
  userId,
  searchParams,
}: {
  userId: string;
  searchParams: Promise<{ tripId?: string }>;
}) {
  const { tripId: defaultTripId } = await searchParams;

  const memberships = await prisma.tripMember.findMany({
    where: {
      userId,
      status: "ACTIVE",
      trip: { isArchived: false, isLocked: false },
    },
    include: {
      trip: {
        include: {
          members: {
            where: { status: "ACTIVE" },
            include: {
              user: {
                select: { id: true, name: true, avatarUrl: true, isGuest: true },
              },
            },
            orderBy: { joinedAt: "asc" },
          },
          splitPresets: {
            include: {
              members: { select: { userId: true, weight: true } },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
    orderBy: { trip: { startDate: "desc" } },
  });

  const trips: ExpenseFormTripOption[] = memberships.map((m) => ({
    id: m.trip.id,
    name: m.trip.name,
    currency: m.trip.currency,
    members: m.trip.members.map((tm) => ({
      userId: tm.user.id,
      name: tm.user.name,
      avatarUrl: tm.user.avatarUrl,
      isGuest: tm.user.isGuest,
    })),
    presets: m.trip.splitPresets.map((p) => ({
      id: p.id,
      name: p.name,
      members: p.members,
    })),
  }));

  if (trips.length === 0) {
    return (
      <EmptyState
        title="No active trips yet"
        description="Create a trip and add your friends first. Then you can split bills with them."
        action={
          <Button asChild>
            <Link href="/trips">Go to trips</Link>
          </Button>
        }
      />
    );
  }

  return (
    <ExpenseForm
      trips={trips}
      currentUserId={userId}
      defaultTripId={defaultTripId}
    />
  );
}

export default function NewExpensePage({
  searchParams,
}: {
  searchParams: Promise<{ tripId?: string }>;
}) {
  return (
    <AuthenticatedShell fallback={<NewExpenseSkeleton />}>
      {(user) => (
        <div className="max-w-3xl mx-auto space-y-6">
          <PageHeader title="Add expense" />
          <Suspense
            fallback={
              <div className="space-y-6" aria-busy="true">
                <div className="h-56 rounded-xl border border-border bg-card animate-pulse" />
                <div className="h-40 rounded-xl border border-border bg-card animate-pulse" />
              </div>
            }
          >
            <NewExpenseContent userId={user.id} searchParams={searchParams} />
          </Suspense>
        </div>
      )}
    </AuthenticatedShell>
  );
}
