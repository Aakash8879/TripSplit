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

    const updated = await prisma.$transaction(async (tx) => {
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
        },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: d.isArchived !== undefined
            ? d.isArchived
              ? "TRIP_ARCHIVED"
              : "TRIP_UNARCHIVED"
            : "TRIP_UPDATED",
          entityType: "Trip",
          entityId: tripId,
          summary:
            d.isArchived !== undefined
              ? `${user.name} ${d.isArchived ? "archived" : "reopened"} "${trip.name}"`
              : `${user.name} updated trip details`,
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
