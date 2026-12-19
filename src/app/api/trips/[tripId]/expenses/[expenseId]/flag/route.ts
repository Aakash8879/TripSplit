import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { dispatchNotifications } from "@/lib/services/notifications";

const flagSchema = z.discriminatedUnion("flagged", [
  z.object({
    flagged: z.literal(true),
    reason: z
      .string()
      .trim()
      .min(2, "Add a short reason for flagging this expense")
      .max(240, "Reason must be 240 characters or fewer"),
  }),
  z.object({
    flagged: z.literal(false),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, expenseId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId, isDeleted: false },
      select: {
        id: true,
        title: true,
        payers: { select: { userId: true } },
        participants: { select: { userId: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const parsed = flagSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid flag request" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const expense = await tx.expense.update({
        where: { id: expenseId },
        data: parsed.data.flagged
          ? {
              isFlagged: true,
              flagReason: parsed.data.reason,
              flaggedAt: new Date(),
              flaggedById: user.id,
            }
          : {
              isFlagged: false,
              flagReason: null,
              flaggedAt: null,
              flaggedById: null,
            },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: parsed.data.flagged ? "EXPENSE_FLAGGED" : "EXPENSE_UNFLAGGED",
          entityType: "Expense",
          entityId: expenseId,
          summary: parsed.data.flagged
            ? `${user.name} flagged "${existing.title}": ${parsed.data.reason}`
            : `${user.name} resolved the flag on "${existing.title}"`,
        },
      });

      return expense;
    });

    if (parsed.data.flagged) {
      await dispatchNotifications({
        actorId: user.id,
        tripId,
        recipientUserIds: [
          ...existing.payers.map((p) => p.userId),
          ...existing.participants.map((p) => p.userId),
        ],
        type: "EXPENSE_FLAGGED",
        title: `Expense flagged in ${caller.trip.name}`,
        body: `${user.name} flagged "${existing.title}": ${parsed.data.reason}`,
        href: `/trips/${tripId}`,
      });
    }

    return NextResponse.json({ expense: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error(
      "POST /api/trips/[tripId]/expenses/[expenseId]/flag error:",
      error
    );
    return NextResponse.json(
      { error: "Failed to update expense flag" },
      { status: 500 }
    );
  }
}
