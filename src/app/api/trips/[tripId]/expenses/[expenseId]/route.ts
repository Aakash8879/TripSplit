import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { safeReceiptUrlSchema } from "@/lib/validation";
import { resolveExpenseMoneyAndSplits } from "@/lib/services/expense-payload";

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

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId, isDeleted: false },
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
      select: { userId: true },
    });
    const memberSet = new Set(tripMembers.map((m) => m.userId));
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
          expenseDate: new Date(d.expenseDate),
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

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "EXPENSE_UPDATED",
          entityType: "Expense",
          entityId: expenseId,
          summary: `${user.name} updated expense "${expense.title}" (${expense.currency} ${(expense.amountMinor / 100).toFixed(2)})`,
        },
      });

      return expense;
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
    if (caller.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the trip owner can delete expenses" },
        { status: 403 }
      );
    }

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId, isDeleted: false },
    });

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.expense.update({
        where: { id: expenseId },
        data: { isDeleted: true },
      });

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
