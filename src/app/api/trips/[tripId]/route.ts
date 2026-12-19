import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { getTripWithLedger } from "@/lib/services/trip-ledger";

const updateTripSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  destination: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).nullable().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  budgetMinor: z.number().int().positive().nullable().optional(),
  isArchived: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  newOwnerId: z.string().min(1).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    await requireTripMember(tripId, user.id);

    const data = await getTripWithLedger(tripId);
    if (!data) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("GET /api/trips/[tripId] error:", error);
    return NextResponse.json({ error: "Failed to load trip" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);
    if (caller.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the trip owner can edit or archive this trip" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateTripSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const existingTrip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: { startDate: true, endDate: true },
    });
    if (!existingTrip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    const nextStart =
      d.startDate !== undefined ? new Date(d.startDate) : existingTrip.startDate;
    const nextEnd =
      d.endDate !== undefined ? new Date(d.endDate) : existingTrip.endDate;
    if (Number.isNaN(nextStart.getTime()) || Number.isNaN(nextEnd.getTime())) {
      return NextResponse.json(
        { error: "Invalid start or end date" },
        { status: 400 }
      );
    }
    if (nextEnd < nextStart) {
      return NextResponse.json(
        { error: "End date cannot be before start date" },
        { status: 400 }
      );
    }

    let nextOwnerName: string | null = null;
    if (d.newOwnerId && d.newOwnerId !== user.id) {
      const targetMember = await prisma.tripMember.findUnique({
        where: { tripId_userId: { tripId, userId: d.newOwnerId } },
        include: { user: { select: { name: true, isGuest: true } } },
      });
      if (!targetMember || targetMember.status !== "ACTIVE") {
        return NextResponse.json(
          { error: "New organiser must be an active trip member" },
          { status: 400 }
        );
      }
      if (targetMember.user.isGuest) {
        return NextResponse.json(
          { error: "Guest members without an account cannot be made organiser" },
          { status: 400 }
        );
      }
      nextOwnerName = targetMember.user.name;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (d.newOwnerId && d.newOwnerId !== user.id) {
        await tx.tripMember.update({
          where: { tripId_userId: { tripId, userId: user.id } },
          data: { role: "MEMBER" },
        });
        await tx.tripMember.update({
          where: { tripId_userId: { tripId, userId: d.newOwnerId } },
          data: { role: "OWNER" },
        });
      }

      const trip = await tx.trip.update({
        where: { id: tripId },
        data: {
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.destination !== undefined ? { destination: d.destination } : {}),
          ...(d.description !== undefined ? { description: d.description } : {}),
          ...(d.startDate !== undefined ? { startDate: nextStart } : {}),
          ...(d.endDate !== undefined ? { endDate: nextEnd } : {}),
          ...(d.budgetMinor !== undefined ? { budgetMinor: d.budgetMinor } : {}),
          ...(d.isArchived !== undefined ? { isArchived: d.isArchived } : {}),
          ...(d.isLocked !== undefined ? { isLocked: d.isLocked } : {}),
          ...(d.newOwnerId && d.newOwnerId !== user.id
            ? { createdById: d.newOwnerId }
            : {}),
        },
      });

      const action = nextOwnerName
        ? "OWNERSHIP_TRANSFERRED"
        : d.isArchived !== undefined
          ? d.isArchived
            ? "TRIP_ARCHIVED"
            : "TRIP_UNARCHIVED"
          : d.isLocked !== undefined
            ? d.isLocked
              ? "TRIP_LOCKED"
              : "TRIP_UNLOCKED"
            : "TRIP_UPDATED";

      const summary = nextOwnerName
        ? `${user.name} transferred trip ownership to ${nextOwnerName}`
        : d.isArchived !== undefined
          ? `${user.name} ${d.isArchived ? "archived" : "reopened"} "${trip.name}"`
          : d.isLocked !== undefined
            ? `${user.name} ${d.isLocked ? "locked expenses for settlement" : "unlocked expenses"}`
            : `${user.name} updated trip details`;

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action,
          entityType: "Trip",
          entityId: tripId,
          summary,
        },
      });

      return trip;
    });

    return NextResponse.json({ trip: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("PATCH /api/trips/[tripId] error:", error);
    return NextResponse.json(
      { error: "Failed to update trip" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);
    if (caller.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the trip owner can delete this trip" },
        { status: 403 }
      );
    }

    await prisma.trip.delete({ where: { id: tripId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("DELETE /api/trips/[tripId] error:", error);
    return NextResponse.json(
      { error: "Failed to delete trip" },
      { status: 500 }
    );
  }
}
