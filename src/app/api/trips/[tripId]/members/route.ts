import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import {
  guestNameSchema,
  optionalUpiIdSchema,
  usernameSchema,
} from "@/lib/validation";
import { dispatchNotifications } from "@/lib/services/notifications";

const addUsernameMemberSchema = z.object({
  username: usernameSchema,
});

const addGuestMemberSchema = z.object({
  guestName: guestNameSchema,
  upiId: optionalUpiIdSchema.optional(),
});

const updateMemberSchema = z.object({
  userId: z.string().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  guestName: guestNameSchema.optional(),
  upiId: optionalUpiIdSchema.optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);

    const body = await request.json().catch(() => null);

    // Guest member creation path (no account required)
    if (body && typeof body === "object" && "guestName" in body) {
      const parsedGuest = addGuestMemberSchema.safeParse(body);
      if (!parsedGuest.success) {
        return NextResponse.json(
          { error: parsedGuest.error.issues[0]?.message || "Invalid guest name" },
          { status: 400 }
        );
      }

      const { guestName, upiId = null } = parsedGuest.data;

      const result = await prisma.$transaction(async (tx) => {
        const guest = await tx.user.create({
          data: {
            name: guestName,
            isGuest: true,
            upiId,
          },
          select: {
            id: true,
            name: true,
            username: true,
            avatarUrl: true,
            isGuest: true,
            upiId: true,
          },
        });

        const membership = await tx.tripMember.create({
          data: {
            tripId,
            userId: guest.id,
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
            entityId: guest.id,
            summary: `${user.name} added ${guest.name} (guest) to the trip`,
          },
        });

        return { membership, friend: guest };
      });

      return NextResponse.json(result, { status: 201 });
    }

    // Registered user lookup path
    const parsed = addUsernameMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid username" },
        { status: 400 }
      );
    }

    const friend = await prisma.user.findUnique({
      where: { username: parsed.data.username },
      select: {
        id: true,
        name: true,
        username: true,
        avatarUrl: true,
        isGuest: true,
        upiId: true,
      },
    });

    if (!friend) {
      return NextResponse.json(
        {
          error:
            "No user found with that username. Add them as a guest now, or share an invite link so they can sign up and join!",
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

    await dispatchNotifications({
      actorId: user.id,
      tripId,
      recipientUserIds: [friend.id],
      type: "TRIP_MEMBER_ADDED",
      title: `Added to ${caller.trip.name}`,
      body: `${user.name} added you to ${caller.trip.name}`,
      href: `/trips/${tripId}`,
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

    const body = await request.json().catch(() => null);
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const { userId, status, guestName, upiId } = parsed.data;
    const hasGuestEdit = guestName !== undefined || upiId !== undefined;

    if (!status && !hasGuestEdit) {
      return NextResponse.json({ error: "No changes provided" }, { status: 400 });
    }

    const target = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId } },
      include: { user: { select: { name: true, isGuest: true, upiId: true } } },
    });

    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    if (status !== undefined) {
      if (caller.role !== "OWNER" && userId !== user.id) {
        return NextResponse.json(
          { error: "Only the trip owner can change another member's status" },
          { status: 403 }
        );
      }

      if (target.role === "OWNER" && status === "INACTIVE") {
        return NextResponse.json(
          { error: "Trip owner cannot be deactivated" },
          { status: 400 }
        );
      }
    }

    if (hasGuestEdit && !target.user.isGuest) {
      return NextResponse.json(
        { error: "Only guest members can be edited here" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (hasGuestEdit) {
        await tx.user.update({
          where: { id: userId },
          data: {
            ...(guestName !== undefined ? { name: guestName } : {}),
            ...(upiId !== undefined ? { upiId } : {}),
          },
        });
      }

      const m = status
        ? await tx.tripMember.update({
            where: { id: target.id },
            data: {
              status,
              leftAt: status === "INACTIVE" ? new Date() : null,
            },
          })
        : target;

      const summary = status
        ? `${user.name} marked ${guestName ?? target.user.name} as ${status.toLowerCase()}`
        : guestName && guestName !== target.user.name
          ? `${user.name} renamed guest ${target.user.name} to ${guestName}`
          : `${user.name} updated UPI details for ${target.user.name}`;

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: status
            ? status === "INACTIVE"
              ? "MEMBER_DEACTIVATED"
              : "MEMBER_REACTIVATED"
            : "GUEST_UPDATED",
          entityType: "TripMember",
          entityId: userId,
          summary,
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
