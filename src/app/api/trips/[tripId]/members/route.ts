import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { usernameSchema } from "@/lib/validation";

const addMemberSchema = z.object({
  username: usernameSchema,
});

const updateMemberSchema = z.object({
  userId: z.string().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    await requireTripMember(tripId, user.id);

    const body = await request.json();
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid username" },
        { status: 400 }
      );
    }

    const friend = await prisma.user.findUnique({
      where: { username: parsed.data.username },
      select: { id: true, name: true, username: true, avatarUrl: true },
    });

    if (!friend) {
      return NextResponse.json(
        {
          error:
            "No user found with that username. Share an invite link so they can sign up and join!",
        },
        { status: 404 }
      );
    }

    const existing = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: friend.id } },
    });

    if (existing && existing.status === "ACTIVE") {
      return NextResponse.json(
        { error: `${friend.name} is already a member of this trip` },
        { status: 409 }
      );
    }

    const membership = await prisma.$transaction(async (tx) => {
      const m = existing
        ? await tx.tripMember.update({
            where: { id: existing.id },
            data: { status: "ACTIVE", leftAt: null },
          })
        : await tx.tripMember.create({
            data: {
              tripId,
              userId: friend.id,
              role: "MEMBER",
              status: "ACTIVE",
            },
          });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "MEMBER_ADDED",
          entityType: "TripMember",
          entityId: friend.id,
          summary: `${user.name} added ${friend.name} to the trip`,
        },
      });

      return m;
    });

    return NextResponse.json({ membership, friend }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("POST /api/trips/[tripId]/members error:", error);
    return NextResponse.json(
      { error: "Failed to add member" },
      { status: 500 }
    );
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

    const body = await request.json();
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { userId, status } = parsed.data;

    if (caller.role !== "OWNER" && userId !== user.id) {
      return NextResponse.json(
        { error: "Only the trip owner can change another member's status" },
        { status: 403 }
      );
    }

    const target = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId } },
      include: { user: { select: { name: true } } },
    });

    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    if (target.role === "OWNER" && status === "INACTIVE") {
      return NextResponse.json(
        { error: "Trip owner cannot be deactivated" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.tripMember.update({
        where: { id: target.id },
        data: {
          status,
          leftAt: status === "INACTIVE" ? new Date() : null,
        },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: status === "INACTIVE" ? "MEMBER_DEACTIVATED" : "MEMBER_REACTIVATED",
          entityType: "TripMember",
          entityId: userId,
          summary: `${user.name} marked ${target.user.name} as ${status.toLowerCase()}`,
        },
      });

      return m;
    });

    return NextResponse.json({ membership: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("PATCH /api/trips/[tripId]/members error:", error);
    return NextResponse.json(
      { error: "Failed to update member" },
      { status: 500 }
    );
  }
}
