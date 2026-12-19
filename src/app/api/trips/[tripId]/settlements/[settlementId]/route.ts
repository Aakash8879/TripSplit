import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import {
  dispatchNotifications,
  formatNotificationAmount,
} from "@/lib/services/notifications";

const actionSchema = z
  .object({
    action: z.enum(["confirm", "reverse"]).default("reverse"),
  })
  .optional();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string; settlementId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, settlementId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);

    const rawBody = await request.json().catch(() => undefined);
    const parsed = actionSchema.safeParse(rawBody);
    const action = parsed.success ? (parsed.data?.action ?? "reverse") : "reverse";

    const existing = await prisma.settlement.findFirst({
      where: {
        id: settlementId,
        tripId,
        status: action === "confirm" ? "PENDING" : { in: ["PENDING", "COMPLETED"] },
      },
      include: {
        fromUser: { select: { name: true } },
        toUser: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        {
          error:
            action === "confirm"
              ? "Pending settlement not found"
              : "Active settlement not found",
        },
        { status: 404 }
      );
    }

    if (action === "confirm") {
      if (caller.role !== "OWNER" && existing.toUserId !== user.id) {
        return NextResponse.json(
          { error: "Only the recipient or trip owner can confirm receipt" },
          { status: 403 }
        );
      }

      const confirmed = await prisma.$transaction(async (tx) => {
        const s = await tx.settlement.update({
          where: { id: settlementId },
          data: {
            status: "COMPLETED",
            confirmedAt: new Date(),
            confirmedById: user.id,
          },
        });

        await tx.activityLog.create({
          data: {
            tripId,
            actorId: user.id,
            action: "SETTLEMENT_CONFIRMED",
            entityType: "Settlement",
            entityId: settlementId,
            summary: `${user.name} confirmed ${existing.fromUser.name}'s ${existing.currency} ${(existing.amountMinor / 100).toFixed(2)} payment to ${existing.toUser.name}`,
          },
        });

        return s;
      });

      await dispatchNotifications({
        actorId: user.id,
        tripId,
        recipientUserIds: [existing.fromUserId],
        type: "PAYMENT_CONFIRMED",
        title: `Payment confirmed in ${caller.trip.name}`,
        body: `${user.name} confirmed your ${formatNotificationAmount(existing.amountMinor, existing.currency)} payment`,
        href: `/trips/${tripId}?tab=settlements`,
      });

      return NextResponse.json({ settlement: confirmed });
    }

    // Reverse: owner can reverse any settlement; sender can cancel their own PENDING settlement.
    const canReversePendingSelf =
      existing.status === "PENDING" && existing.fromUserId === user.id;
    if (caller.role !== "OWNER" && !canReversePendingSelf) {
      return NextResponse.json(
        { error: "Only the trip owner can reverse completed settlements" },
        { status: 403 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.settlement.update({
        where: { id: settlementId },
        data: { status: "REVERSED" },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "SETTLEMENT_REVERSED",
          entityType: "Settlement",
          entityId: settlementId,
          summary: `${user.name} reversed ${existing.kind === "ADVANCE" ? "advance" : "settlement"} (${existing.fromUser.name} → ${existing.toUser.name})`,
        },
      });

      return s;
    });

    await dispatchNotifications({
      actorId: user.id,
      tripId,
      recipientUserIds: [existing.fromUserId, existing.toUserId],
      type: "PAYMENT_REVERSED",
      title: `Payment reversed in ${caller.trip.name}`,
      body: `${user.name} reversed ${existing.fromUser.name} → ${existing.toUser.name} (${formatNotificationAmount(existing.amountMinor, existing.currency)})`,
      href: `/trips/${tripId}?tab=settlements`,
    });

    return NextResponse.json({ settlement: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("PATCH /api/trips/[tripId]/settlements/[settlementId] error:", error);
    return NextResponse.json(
      { error: "Failed to update settlement" },
      { status: 500 }
    );
  }
}
