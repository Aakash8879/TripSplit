import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";

const presetSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Preset name must be at least 2 characters")
    .max(40, "Preset name must be 40 characters or fewer"),
  members: z
    .array(
      z.object({
        userId: z.string().min(1),
        weight: z.number().int().min(1).max(100_000).default(100),
      })
    )
    .min(1, "Select at least one member for the preset"),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const membership = await requireTripMember(tripId, user.id);
    if (membership.trip.isArchived || membership.trip.isLocked) {
      return NextResponse.json(
        { error: "Unlock or reopen this trip before changing presets" },
        { status: 409 }
      );
    }

    const presets = await prisma.splitPreset.findMany({
      where: { tripId },
      include: { members: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ presets });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("GET /api/trips/[tripId]/presets error:", error);
    return NextResponse.json(
      { error: "Failed to load presets" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const membership = await requireTripMember(tripId, user.id);
    if (membership.trip.isArchived || membership.trip.isLocked) {
      return NextResponse.json(
        { error: "Unlock or reopen this trip before changing presets" },
        { status: 409 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = presetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid preset" },
        { status: 400 }
      );
    }

    const { name, members } = parsed.data;
    const deduped = Array.from(
      new Map(members.map((m) => [m.userId, m])).values()
    );

    const tripMembers = await prisma.tripMember.findMany({
      where: { tripId, status: "ACTIVE" },
      select: { userId: true },
    });
    const activeSet = new Set(tripMembers.map((m) => m.userId));
    for (const m of deduped) {
      if (!activeSet.has(m.userId)) {
        return NextResponse.json(
          { error: "All preset members must belong to the trip" },
          { status: 400 }
        );
      }
    }

    const preset = await prisma.$transaction(async (tx) => {
      const created = await tx.splitPreset.create({
        data: {
          tripId,
          name,
          members: {
            create: deduped.map((m) => ({
              userId: m.userId,
              weight: m.weight,
            })),
          },
        },
        include: { members: true },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "PRESET_CREATED",
          entityType: "SplitPreset",
          entityId: created.id,
          summary: `${user.name} saved split preset "${created.name}"`,
        },
      });

      return created;
    });

    return NextResponse.json({ preset }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A preset with that name already exists on this trip" },
        { status: 409 }
      );
    }
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("POST /api/trips/[tripId]/presets error:", error);
    return NextResponse.json(
      { error: "Failed to save preset" },
      { status: 500 }
    );
  }
}
