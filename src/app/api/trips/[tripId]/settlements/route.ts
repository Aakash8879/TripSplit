import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import {
  calculateTripLedger,
  validateAdvanceTransfer,
  validateSettlementAgainstLedger,
} from "@/lib/finance/engine";
import {
  dispatchNotifications,
  formatNotificationAmount,
} from "@/lib/services/notifications";

const settlementSchema = z.object({
  fromUserId: z.string().min(1),
  toUserId: z.string().min(1),
  amountMinor: z.number().int().positive("Amount must be greater than zero"),
  currency: z.string().trim().length(3).optional(),
  kind: z.enum(["SETTLEMENT", "ADVANCE"]).default("SETTLEMENT"),
  requireConfirmation: z.boolean().optional(),
  note: z.string().trim().max(250).nullable().optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  let idempotencyKeyFromBody: string | undefined;
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const membership = await requireTripMember(tripId, user.id);

    if (membership.trip.isArchived) {
      return NextResponse.json(
        { error: "This trip is archived. Reopen it in Trip settings to record payments." },
        { status: 409 }
      );
    }

    const body = await request.json();
    const parsed = settlementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const tripCurrency = membership.trip.currency;
    if (d.currency && d.currency.toUpperCase() !== tripCurrency) {
      return NextResponse.json(
        { error: `This trip uses ${tripCurrency}. Amounts must be entered in ${tripCurrency}.` },
        { status: 400 }
      );
    }
    idempotencyKeyFromBody = d.idempotencyKey;

    if (d.fromUserId === d.toUserId) {
      return NextResponse.json(
        { error: "Payer and receiver cannot be the same person" },
        { status: 400 }
      );
    }

    if (d.idempotencyKey) {
      const existing = await prisma.settlement.findUnique({
        where: {
          tripId_idempotencyKey: {
            tripId,
            idempotencyKey: d.idempotencyKey,
          },
        },
      });
      if (existing) {
        return NextResponse.json({ settlement: existing, deduplicated: true });
      }
    }

    const settlement = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({
        where: { id: tripId },
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, username: true, avatarUrl: true },
              },
            },
          },
          expenses: {
            where: { isDeleted: false },
            include: { payers: true, splits: true },
          },
          settlements: true,
        },
      });

      if (!trip) {
        throw new Error("NOT_FOUND");
      }

      const ledger = calculateTripLedger(
        trip.members.map((m) => ({
          userId: m.userId,
          name: m.user.name,
          username: m.user.username ?? "",
          avatarUrl: m.user.avatarUrl,
          status: m.status,
        })),
        trip.expenses.map((e) => ({
          id: e.id,
          amountMinor: e.amountMinor,
          isDeleted: e.isDeleted,
          payers: e.payers.map((p) => ({
            userId: p.userId,
            amountPaidMinor: p.amountPaidMinor,
          })),
          splits: e.splits.map((s) => ({
            userId: s.userId,
            amountOwedMinor: s.amountOwedMinor,
          })),
        })),
        trip.settlements.map((s) => ({
          id: s.id,
          fromUserId: s.fromUserId,
          toUserId: s.toUserId,
          amountMinor: s.amountMinor,
          kind: s.kind,
          status: s.status,
        }))
      );

      if (d.kind === "ADVANCE") {
        validateAdvanceTransfer(
          ledger,
          d.fromUserId,
          d.toUserId,
          d.amountMinor
        );
      } else {
        validateSettlementAgainstLedger(
          ledger,
          d.fromUserId,
          d.toUserId,
          d.amountMinor
        );
      }

      const nameById = new Map(
        trip.members.map((m) => [m.userId, m.user.name])
      );

      const initialStatus = d.requireConfirmation ? "PENDING" : "COMPLETED";

      const created = await tx.settlement.create({
        data: {
          tripId,
          fromUserId: d.fromUserId,
          toUserId: d.toUserId,
          amountMinor: d.amountMinor,
          currency: tripCurrency,
          kind: d.kind,
          status: initialStatus,
          note: d.note || null,
          idempotencyKey: d.idempotencyKey ?? null,
          createdById: user.id,
          ...(initialStatus === "COMPLETED"
            ? { confirmedAt: new Date(), confirmedById: user.id }
            : {}),
        },
      });

      const fromName = nameById.get(d.fromUserId) ?? "Friend";
      const toName = nameById.get(d.toUserId) ?? "Friend";
      const amtStr = `${created.currency} ${(created.amountMinor / 100).toFixed(2)}`;

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action:
            initialStatus === "PENDING"
              ? d.kind === "ADVANCE"
                ? "ADVANCE_PENDING"
                : "SETTLEMENT_PENDING"
              : d.kind === "ADVANCE"
                ? "ADVANCE_RECORDED"
                : "SETTLEMENT_RECORDED",
          entityType: "Settlement",
          entityId: created.id,
          summary:
            initialStatus === "PENDING"
              ? `${fromName} marked ${amtStr} ${d.kind === "ADVANCE" ? "advance" : "payment"} to ${toName} (awaiting confirmation)`
              : d.kind === "ADVANCE"
                ? `${fromName} added ${amtStr} advance/pool to ${toName}`
                : `${fromName} paid ${toName} ${amtStr}`,
        },
      });

      return created;
    });

    const amountLabel = formatNotificationAmount(
      settlement.amountMinor,
      settlement.currency
    );
    if (settlement.status === "PENDING") {
      await dispatchNotifications({
        actorId: user.id,
        tripId,
        recipientUserIds: [settlement.toUserId],
        type: "PAYMENT_PENDING",
        title: `Confirm payment in ${membership.trip.name}`,
        body: `${user.name} marked ${amountLabel} as paid — tap to confirm`,
        href: `/trips/${tripId}?tab=settlements`,
      });
    } else {
      await dispatchNotifications({
        actorId: user.id,
        tripId,
        recipientUserIds: [settlement.fromUserId, settlement.toUserId],
        type: "PAYMENT_RECORDED",
        title:
          settlement.kind === "ADVANCE"
            ? `Pool advance in ${membership.trip.name}`
            : `Payment recorded in ${membership.trip.name}`,
        body: `${user.name} recorded ${amountLabel} (${settlement.kind === "ADVANCE" ? "pool advance" : "settlement"})`,
        href: `/trips/${tripId}?tab=settlements`,
      });
    }

    return NextResponse.json({ settlement }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      idempotencyKeyFromBody
    ) {
      const { tripId } = await context.params;
      const existing = await prisma.settlement.findUnique({
        where: {
          tripId_idempotencyKey: {
            tripId,
            idempotencyKey: idempotencyKeyFromBody,
          },
        },
      });
      if (existing) {
        return NextResponse.json({ settlement: existing, deduplicated: true });
      }
    }
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      error instanceof Error &&
      (error.message.includes("exceeds") ||
        error.message.includes("does not owe") ||
        error.message.includes("is not owed") ||
        error.message.includes("must belong to the trip") ||
        error.message.includes("cannot be the same"))
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/trips/[tripId]/settlements error:", error);
    return NextResponse.json(
      { error: "Failed to record settlement" },
      { status: 500 }
    );
  }
}
