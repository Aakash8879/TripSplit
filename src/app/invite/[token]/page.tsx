import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { AcceptInviteCard } from "@/components/trips/accept-invite-card";
import { InviteSkeleton } from "@/components/layout/page-skeletons";

async function InviteContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirect=${encodeURIComponent(`/invite/${token}`)}`);
  }

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: {
      trip: true,
      createdBy: { select: { name: true } },
    },
  });

  if (!invitation || invitation.expiresAt < new Date()) {
    notFound();
  }

  return (
    <AcceptInviteCard
      token={token}
      tripName={invitation.trip.name}
      destination={invitation.trip.destination}
      startDate={invitation.trip.startDate.toISOString()}
      endDate={invitation.trip.endDate.toISOString()}
      invitedBy={invitation.createdBy.name}
    />
  );
}

export default function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<InviteSkeleton />}>
      <InviteContent params={params} />
    </Suspense>
  );
}
