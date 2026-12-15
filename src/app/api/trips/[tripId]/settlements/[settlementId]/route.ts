import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ tripId: string; settlementId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, settlementId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);
    if (caller.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the trip owner can reverse settlements" },
        { status: 403 }
      );
    }

    const existing = await prisma.settlement.findFirst({
      where: { id: settlementId, tripId, status: "COMPLETED" },
      include: {
        fromUser: { select: { name: true } },
        toUser: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Active settlement not found" },
        { status: 404 }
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
          summary: `${user.name} reversed settlement (${existing.fromUser.name} → ${existing.toUser.name})`,
        },
      });

      return s;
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
      { error: "Failed to reverse settlement" },
      { status: 500 }
    );
  }
}
