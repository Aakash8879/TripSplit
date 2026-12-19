import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { claimGuestMemberInTrip } from "@/lib/services/guest-claim";
import {
  dispatchNotifications,
  getActiveTripMemberIds,
} from "@/lib/services/notifications";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: {
        trip: {
          select: {
            id: true,
            name: true,
            destination: true,
            startDate: true,
            endDate: true,
          },
        },
        createdBy: {
          select: { name: true },
        },
        guestUser: {
          select: { id: true, name: true, isGuest: true },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found" },
        { status: 404 }
      );
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This invitation link has expired" },
        { status: 410 }
      );
    }

    if (invitation.guestUserId && invitation.acceptedAt) {
      return NextResponse.json(
        { error: "This guest claim link has already been used" },
        { status: 410 }
      );
    }

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        trip: invitation.trip,
        invitedBy: invitation.createdBy.name,
        claimGuestName:
          invitation.guestUser?.isGuest ? invitation.guestUser.name : null,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (error) {
    console.error("GET /api/invitations/[token] error:", error);
    return NextResponse.json(
      { error: "Failed to load invitation" },
      { status: 500 }
    );
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const user = await requireApiUser();
    const { token } = await context.params;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: {
        trip: true,
        guestUser: { select: { id: true, name: true, isGuest: true } },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found" },
        { status: 404 }
      );
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This invitation link has expired" },
        { status: 410 }
      );
    }

    if (invitation.guestUserId && invitation.acceptedAt) {
      return NextResponse.json(
        { error: "This guest claim link has already been used" },
        { status: 410 }
      );
    }

    if (
      invitation.email &&
      invitation.email.toLowerCase() !== user.email?.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "This invitation was issued for a different account" },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      let claimedGuestName: string | null = null;

      if (invitation.guestUserId && invitation.guestUser?.isGuest) {
        const result = await claimGuestMemberInTrip(tx, {
          tripId: invitation.tripId,
          guestUserId: invitation.guestUserId,
          targetUserId: user.id,
        });
        claimedGuestName = result.claimedGuestName;
      } else {
        const existingMembership = await tx.tripMember.findUnique({
          where: {
            tripId_userId: {
              tripId: invitation.tripId,
              userId: user.id,
            },
          },
        });

        if (existingMembership) {
          if (existingMembership.status !== "ACTIVE") {
            await tx.tripMember.update({
              where: { id: existingMembership.id },
              data: { status: "ACTIVE", leftAt: null },
            });
          }
        } else {
          await tx.tripMember.create({
            data: {
              tripId: invitation.tripId,
              userId: user.id,
              role: "MEMBER",
              status: "ACTIVE",
            },
          });
        }
      }

      if (!invitation.acceptedAt || invitation.guestUserId) {
        await tx.invitation.update({
          where: { id: invitation.id },
          data: {
            acceptedAt: new Date(),
            acceptedById: user.id,
            guestUserId: null,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          tripId: invitation.tripId,
          actorId: user.id,
          action: claimedGuestName
            ? "GUEST_CLAIMED_VIA_INVITE"
            : "MEMBER_JOINED_VIA_INVITE",
          entityType: "TripMember",
          entityId: user.id,
          summary: claimedGuestName
            ? `${user.name} joined and claimed ${claimedGuestName}'s expenses`
            : `${user.name} joined the trip via invite link`,
        },
      });
    });

    const activeIds = await getActiveTripMemberIds(invitation.tripId);
    await dispatchNotifications({
      actorId: user.id,
      tripId: invitation.tripId,
      recipientUserIds: activeIds,
      type: "TRIP_INVITE_JOINED",
      title: `Friend joined ${invitation.trip.name}`,
      body: `${user.name} joined ${invitation.trip.name}`,
      href: `/trips/${invitation.tripId}?tab=members`,
    });

    return NextResponse.json({ tripId: invitation.tripId });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/invitations/[token] error:", error);
    return NextResponse.json(
      { error: "Failed to accept invitation" },
      { status: 500 }
    );
  }
}
