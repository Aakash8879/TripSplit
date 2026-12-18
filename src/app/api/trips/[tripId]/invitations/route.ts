import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { env } from "@/lib/env";

const createInvitationSchema = z
  .object({
    guestUserId: z.string().min(1).optional(),
  })
  .optional();

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    await requireTripMember(tripId, user.id);

    const rawBody = await request.json().catch(() => undefined);
    const parsed = createInvitationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid invitation request" },
        { status: 400 }
      );
    }

    const guestUserId = parsed.data?.guestUserId;
    let guestName: string | null = null;

    if (guestUserId) {
      const guestMembership = await prisma.tripMember.findUnique({
        where: { tripId_userId: { tripId, userId: guestUserId } },
        include: { user: { select: { name: true, isGuest: true } } },
      });
      if (!guestMembership || !guestMembership.user.isGuest) {
        return NextResponse.json(
          { error: "Guest member not found on this trip" },
          { status: 404 }
        );
      }
      guestName = guestMembership.user.name;
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await prisma.$transaction(async (tx) => {
      const inv = await tx.invitation.create({
        data: {
          tripId,
          token,
          guestUserId: guestUserId ?? null,
          createdById: user.id,
          expiresAt,
        },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "INVITATION_CREATED",
          entityType: "Invitation",
          entityId: inv.id,
          summary: guestName
            ? `${user.name} created a claim invite link for ${guestName}`
            : `${user.name} generated an invite link`,
        },
      });

      return inv;
    });

    const host = request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "http";
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL &&
      !process.env.NEXT_PUBLIC_APP_URL.includes("localhost")
        ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")
        : host
          ? `${proto}://${host}`
          : env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

    const inviteUrl = `${baseUrl}/invite/${invitation.token}`;

    return NextResponse.json({ invitation, inviteUrl }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("POST /api/trips/[tripId]/invitations error:", error);
    return NextResponse.json(
      { error: "Failed to create invitation" },
      { status: 500 }
    );
  }
}
