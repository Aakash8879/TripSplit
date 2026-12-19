import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { safeReceiptUrlSchema } from "@/lib/validation";
import { buildExpenseUpdateDiff } from "@/lib/services/expense-diff";
import { resolveExpenseMoneyAndSplits } from "@/lib/services/expense-payload";
import { cleanupOrphanedReceipt } from "@/lib/services/receipt-cleanup";
import {
  dispatchNotifications,
  formatNotificationAmount,
} from "@/lib/services/notifications";

const expenseItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  amountMinor: z.number().int().positive(),
  userIds: z.array(z.string().min(1)).min(1),
});

const updateExpenseSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  amountMinor: z.number().int().positive(),
  currency: z.string().trim().length(3).optional(),
  originalAmountMinor: z.number().int().positive().nullable().optional(),
  originalCurrency: z.string().trim().length(3).nullable().optional(),
  fxRateMicros: z.number().int().positive().nullable().optional(),
  category: z.enum([
    "HOTEL",
    "FOOD",
    "TRANSPORT",
    "FUEL",
    "SHOPPING",
    "ACTIVITIES",
    "FLIGHTS",
    "OTHER",
  ]),
  splitMethod: z.enum([
    "EQUAL",
    "EXACT",
    "PERCENTAGE",
    "UNEQUAL",
    "SHARES",
    "ITEMIZED",
  ]),
  expenseDate: z.string().min(1),
  receiptUrl: safeReceiptUrlSchema,
  taxMinor: z.number().int().nonnegative().optional(),
  discountMinor: z.number().int().nonnegative().optional(),
  items: z.array(expenseItemSchema).max(200).optional(),
  payers: z
    .array(
      z.object({
        userId: z.string().min(1),
        amountPaidMinor: z.number().int().positive(),
      })
    )
    .min(1),
  participants: z
    .array(
      z.object({
        userId: z.string().min(1),
        amountOwedMinor: z.number().int().nonnegative().optional(),
        percentageBps: z.number().int().nonnegative().optional(),
        shareWeightUnits: z.number().int().nonnegative().optional(),
      })
    )
    .default([]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, expenseId } = await context.params;
    const membership = await requireTripMember(tripId, user.id);

    if (membership.trip.isArchived) {
      return NextResponse.json(
        { error: "This trip is archived. Reopen it in Trip settings to edit expenses." },
        { status: 409 }
      );
    }
    if (membership.trip.isLocked) {
      return NextResponse.json(
        { error: "This trip is locked for final settlement. Unlock it in Trip settings to edit expenses." },
        { status: 409 }
      );
    }

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId, isDeleted: false },
      include: {
        payers: { select: { userId: true, amountPaidMinor: true } },
        splits: { select: { userId: true, amountOwedMinor: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const tripCurrency = membership.trip.currency;

    const expenseDate = new Date(d.expenseDate);
    if (Number.isNaN(expenseDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid expense date" },
        { status: 400 }
      );
    }

    const tripMembers = await prisma.tripMember.findMany({
      where: { tripId },
      include: { user: { select: { name: true } } },
    });
    const memberSet = new Set(tripMembers.map((m) => m.userId));
    const nameByUserId = new Map(
      tripMembers.map((m) => [m.userId, m.user.name])
    );
    for (const p of d.payers) {
      if (!memberSet.has(p.userId)) {
        return NextResponse.json(
          { error: "All payers must be trip members" },
          { status: 400 }
        );
      }
    }
    for (const p of d.participants) {
      if (!memberSet.has(p.userId)) {
        return NextResponse.json(
          { error: "All participants must be trip members" },
          { status: 400 }
        );
      }
    }
    if (d.splitMethod === "ITEMIZED" && d.items) {
      for (const item of d.items) {
        for (const uid of item.userIds) {
          if (!memberSet.has(uid)) {
            return NextResponse.json(
              { error: "All item assignees must be trip members" },
              { status: 400 }
            );
          }
        }
      }
    }

    let normalized;
    try {
      normalized = resolveExpenseMoneyAndSplits({
        tripCurrency,
        amountMinor: d.amountMinor,
        currency: d.currency,
        originalAmountMinor: d.originalAmountMinor,
        originalCurrency: d.originalCurrency,
        fxRateMicros: d.fxRateMicros,
        splitMethod: d.splitMethod,
        payers: d.payers,
        participants: d.participants,
        items: d.items,
        taxMinor: d.taxMinor ?? 0,
        discountMinor: d.discountMinor ?? 0,
      });
    } catch (calcError) {
      return NextResponse.json(
        {
          error:
            calcError instanceof Error
              ? calcError.message
              : "Invalid split calculation",
        },
        { status: 400 }
      );
    }

    const {
      amountMinor: resolvedAmountMinor,
      originalAmountMinor,
      originalCurrency,
      fxRateMicros,
      validatedPayers,
      calculatedSplits,
    } = normalized;

    const isItemized = d.splitMethod === "ITEMIZED";
    const diff = buildExpenseUpdateDiff(
      {
        title: existing.title,
        amountMinor: existing.amountMinor,
        currency: existing.currency,
        category: existing.category,
        splitMethod: existing.splitMethod,
        expenseDate: existing.expenseDate,
        receiptUrl: existing.receiptUrl,
        payers: existing.payers,
        splits: existing.splits,
      },
      {
        title: d.title,
        amountMinor: resolvedAmountMinor,
        currency: tripCurrency,
        category: d.category,
        splitMethod: d.splitMethod,
        expenseDate,
        receiptUrl: d.receiptUrl || null,
        payers: validatedPayers,
        splits: calculatedSplits,
      },
      nameByUserId
    );

    const updated = await prisma.$transaction(async (tx) => {
      await tx.expensePayer.deleteMany({ where: { expenseId } });
      await tx.expenseParticipant.deleteMany({ where: { expenseId } });
      await tx.expenseSplit.deleteMany({ where: { expenseId } });
      await tx.expenseItem.deleteMany({ where: { expenseId } });

      const expense = await tx.expense.update({
        where: { id: expenseId },
        data: {
          title: d.title,
          description: d.description || null,
          amountMinor: resolvedAmountMinor,
          currency: tripCurrency,
          originalAmountMinor,
          originalCurrency,
          fxRateMicros,
          category: d.category,
          splitMethod: d.splitMethod,
          expenseDate,
          receiptUrl: d.receiptUrl || null,
          taxMinor: isItemized ? (d.taxMinor ?? 0) : 0,
          discountMinor: isItemized ? (d.discountMinor ?? 0) : 0,
          payers: {
            create: validatedPayers.map((p) => ({
              userId: p.userId,
              amountPaidMinor: p.amountPaidMinor,
            })),
          },
          participants: {
            create: calculatedSplits.map((s) => ({
              userId: s.userId,
            })),
          },
          splits: {
            create: calculatedSplits.map((s) => ({
              userId: s.userId,
              amountOwedMinor: s.amountOwedMinor,
              percentageBps: s.percentageBps,
              shareWeightUnits: s.shareWeightUnits,
            })),
          },
          ...(isItemized && d.items
            ? {
                items: {
                  create: d.items.map((item, idx) => ({
                    name: item.name,
                    amountMinor: item.amountMinor,
                    sortOrder: idx,
                    assignees: {
                      create: Array.from(new Set(item.userIds)).map((uid) => ({
                        userId: uid,
                      })),
                    },
                  })),
                },
              }
            : {}),
        },
      });

      if (existing.receiptUrl && existing.receiptUrl !== (d.receiptUrl || null)) {
        await cleanupOrphanedReceipt(tx, tripId, existing.receiptUrl);
      }

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "EXPENSE_UPDATED",
          entityType: "Expense",
          entityId: expenseId,
          summary: `${user.name} ${diff.summary}`,
          metadataJson:
            diff.changes.length > 0
              ? JSON.stringify({ changes: diff.changes })
              : null,
        },
      });

      return expense;
    });

    await dispatchNotifications({
      actorId: user.id,
      tripId,
      recipientUserIds: [
        ...validatedPayers.map((p) => p.userId),
        ...calculatedSplits.map((s) => s.userId),
      ],
      type: "EXPENSE_UPDATED",
      title: `Expense updated in ${membership.trip.name}`,
      body: `${user.name} updated "${updated.title}" (${formatNotificationAmount(updated.amountMinor, updated.currency)})`,
      href: `/trips/${tripId}`,
    });

    return NextResponse.json({ expense: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("PATCH /api/trips/[tripId]/expenses/[expenseId] error:", error);
    return NextResponse.json(
      { error: "Failed to update expense" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, expenseId } = await context.params;
    const caller = await requireTripMember(tripId, user.id);

    if (caller.trip.isArchived) {
      return NextResponse.json(
        { error: "This trip is archived. Reopen it in Trip settings to delete expenses." },
        { status: 409 }
      );
    }
    if (caller.trip.isLocked) {
      return NextResponse.json(
        { error: "This trip is locked for final settlement. Unlock it in Trip settings to delete expenses." },
        { status: 409 }
      );
    }

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId, isDeleted: false },
    });

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    if (caller.role !== "OWNER" && existing.createdById !== user.id) {
      return NextResponse.json(
        { error: "Only the trip owner or the person who added this expense can delete it" },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.expense.update({
        where: { id: expenseId },
        data: { isDeleted: true },
      });

      await cleanupOrphanedReceipt(tx, tripId, existing.receiptUrl);

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "EXPENSE_DELETED",
          entityType: "Expense",
          entityId: expenseId,
          summary: `${user.name} deleted expense "${existing.title}"`,
        },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("DELETE /api/trips/[tripId]/expenses/[expenseId] error:", error);
    return NextResponse.json(
      { error: "Failed to delete expense" },
      { status: 500 }
    );
  }
}
