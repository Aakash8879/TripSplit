import { Suspense } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { NewExpenseSkeleton } from "@/components/layout/page-skeletons";
import {
  ExpenseForm,
  type ExpenseFormTripOption,
} from "@/components/expenses/expense-form";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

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
      trip: { isArchived: false },
    },
    include: {
      trip: {
        include: {
          members: {
            where: { status: "ACTIVE" },
            include: {
              user: {
                select: { id: true, name: true, avatarUrl: true },
              },
            },
            orderBy: { joinedAt: "asc" },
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
    })),
  }));

  if (trips.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="No active trips yet"
        description="Create a trip first and add your friends before logging expenses."
        action={
          <Link href="/trips">
            <Button>Go to My Trips</Button>
          </Link>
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
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Add Expense
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Record who paid and how the expense should be split.
            </p>
          </div>
          <Suspense
            fallback={
              <div className="space-y-6" aria-busy="true">
                <div className="h-56 rounded-xl border border-slate-200 bg-white animate-pulse" />
                <div className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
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
