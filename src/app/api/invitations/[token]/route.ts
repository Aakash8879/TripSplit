import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";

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

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        trip: invitation.trip,
        invitedBy: invitation.createdBy.name,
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
      include: { trip: true },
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

    if (
      invitation.email &&
      invitation.email.toLowerCase() !== user.email.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "This invitation was issued for a different email address" },
        { status: 403 }
      );
    }

    const existingMembership = await prisma.tripMember.findUnique({
      where: {
        tripId_userId: {
          tripId: invitation.tripId,
          userId: user.id,
        },
      },
    });

    await prisma.$transaction(async (tx) => {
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

      if (!invitation.acceptedAt) {
        await tx.invitation.update({
          where: { id: invitation.id },
          data: {
            acceptedAt: new Date(),
            acceptedById: user.id,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          tripId: invitation.tripId,
          actorId: user.id,
          action: "MEMBER_JOINED_VIA_INVITE",
          entityType: "TripMember",
          entityId: user.id,
          summary: `${user.name} joined the trip via invite link`,
        },
      });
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
