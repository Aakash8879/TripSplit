import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { getUserDashboardSummary } from "@/lib/services/trip-ledger";
import { guestNameSchema, usernameSchema } from "@/lib/validation";

const createTripSchema = z.object({
  name: z.string().trim().min(2, "Trip name is required").max(80),
  destination: z.string().trim().min(2, "Destination is required").max(80),
  description: z.string().trim().max(400).optional(),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  budgetMinor: z.number().int().positive().nullable().optional(),
  currency: z.string().trim().min(3).max(3).default("INR"),
  memberUsernames: z.array(usernameSchema).max(50).optional(),
  guestNames: z.array(guestNameSchema).max(50).optional(),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const summary = await getUserDashboardSummary(user.id);
    return NextResponse.json({ trips: summary.trips });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/trips error:", error);
    return NextResponse.json({ error: "Failed to load trips" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const parsed = createTripSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      name,
      destination,
      description,
      startDate,
      endDate,
      budgetMinor,
      currency,
      memberUsernames = [],
      guestNames = [],
    } = parsed.data;

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return NextResponse.json(
        { error: "Invalid start or end date" },
        { status: 400 }
      );
    }
    if (end < start) {
      return NextResponse.json(
        { error: "End date cannot be before start date" },
        { status: 400 }
      );
    }

    const friendUsernames = Array.from(
      new Set(memberUsernames.filter((u) => u !== user.username))
    );

    const existingFriends = friendUsernames.length
      ? await prisma.user.findMany({
          where: { username: { in: friendUsernames } },
          select: { id: true, username: true },
        })
      : [];
    const found = new Set(existingFriends.map((f) => f.username));
    const missing = friendUsernames.filter((u) => !found.has(u));
    if (missing.length > 0) {
      return NextResponse.json(
        {
          error: `No user found for ${missing.map((u) => `@${u}`).join(", ")}. Check the spelling, or leave them out and share an invite link later.`,
        },
        { status: 400 }
      );
    }

    const trip = await prisma.$transaction(async (tx) => {
      const createdGuests = await Promise.all(
        guestNames.map((guestName) =>
          tx.user.create({
            data: { name: guestName, isGuest: true },
            select: { id: true },
          })
        )
      );

      const created = await tx.trip.create({
        data: {
          name,
          destination,
          description: description || null,
          startDate: start,
          endDate: end,
          budgetMinor: budgetMinor ?? null,
          currency: currency.toUpperCase(),
          createdById: user.id,
          members: {
            create: [
              {
                userId: user.id,
                role: "OWNER",
                status: "ACTIVE",
              },
              ...existingFriends.map((f) => ({
                userId: f.id,
                role: "MEMBER" as const,
                status: "ACTIVE" as const,
              })),
              ...createdGuests.map((g) => ({
                userId: g.id,
                role: "MEMBER" as const,
                status: "ACTIVE" as const,
              })),
            ],
          },
        },
      });

      await tx.activityLog.create({
        data: {
          tripId: created.id,
          actorId: user.id,
          action: "TRIP_CREATED",
          entityType: "Trip",
          entityId: created.id,
          summary: `${user.name} created trip "${created.name}" (${created.destination})`,
        },
      });

      return created;
    });

    return NextResponse.json({ trip }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/trips error:", error);
    return NextResponse.json(
      { error: "Failed to create trip" },
      { status: 500 }
    );
  }
}
