import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { safeReceiptUrlSchema } from "@/lib/validation";
import { resolveExpenseMoneyAndSplits } from "@/lib/services/expense-payload";
import {
  dispatchNotifications,
  formatNotificationAmount,
} from "@/lib/services/notifications";

const expenseItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(120),
  amountMinor: z.number().int().positive("Item amount must be positive"),
  userIds: z.array(z.string().min(1)).min(1, "Assign item to at least one person"),
});

const expenseSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  amountMinor: z.number().int().positive("Amount must be greater than zero"),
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
  expenseDate: z.string().min(1, "Expense date is required"),
  receiptUrl: safeReceiptUrlSchema,
  taxMinor: z.number().int().nonnegative().optional(),
  discountMinor: z.number().int().nonnegative().optional(),
  items: z.array(expenseItemSchema).max(200).optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
  payers: z
    .array(
      z.object({
        userId: z.string().min(1),
        amountPaidMinor: z.number().int().positive(),
      })
    )
    .min(1, "At least one payer is required"),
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
        { error: "This trip is archived. Reopen it in Trip settings to add expenses." },
        { status: 409 }
      );
    }
    if (membership.trip.isLocked) {
      return NextResponse.json(
        { error: "This trip is locked for final settlement. Unlock it in Trip settings to add expenses." },
        { status: 409 }
      );
    }

    const body = await request.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const tripCurrency = membership.trip.currency;
    idempotencyKeyFromBody = d.idempotencyKey;

    if (d.idempotencyKey) {
      const existing = await prisma.expense.findUnique({
        where: {
          tripId_idempotencyKey: {
            tripId,
            idempotencyKey: d.idempotencyKey,
          },
        },
      });
      if (existing) {
        return NextResponse.json({ expense: existing, deduplicated: true });
      }
    }

    const tripMembers = await prisma.tripMember.findMany({
      where: { tripId, status: "ACTIVE" },
      select: { userId: true },
    });
    const activeMemberSet = new Set(tripMembers.map((m) => m.userId));

    for (const p of d.payers) {
      if (!activeMemberSet.has(p.userId)) {
        return NextResponse.json(
          { error: "All payers must be active trip members" },
          { status: 400 }
        );
      }
    }
    for (const p of d.participants) {
      if (!activeMemberSet.has(p.userId)) {
        return NextResponse.json(
          { error: "All participants must be active trip members" },
          { status: 400 }
        );
      }
    }
    if (d.splitMethod === "ITEMIZED" && d.items) {
      for (const item of d.items) {
        for (const uid of item.userIds) {
          if (!activeMemberSet.has(uid)) {
            return NextResponse.json(
              { error: "All item assignees must be active trip members" },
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

    const expenseDate = new Date(d.expenseDate);
    if (Number.isNaN(expenseDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid expense date" },
        { status: 400 }
      );
    }

    const isItemized = d.splitMethod === "ITEMIZED";

    const expense = await prisma.$transaction(async (tx) => {
      const created = await tx.expense.create({
        data: {
          tripId,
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
          idempotencyKey: d.idempotencyKey ?? null,
          createdById: user.id,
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
        include: {
          payers: true,
          splits: true,
          items: { include: { assignees: true } },
        },
      });

      await tx.activityLog.create({
        data: {
          tripId,
          actorId: user.id,
          action: "EXPENSE_CREATED",
          entityType: "Expense",
          entityId: created.id,
          summary: `${user.name} added expense "${created.title}" (${created.currency} ${(created.amountMinor / 100).toFixed(2)})`,
        },
      });

      return created;
    });

    await dispatchNotifications({
      actorId: user.id,
      tripId,
      recipientUserIds: [
        ...expense.payers.map((p) => p.userId),
        ...expense.splits.map((s) => s.userId),
      ],
      type: "EXPENSE_ADDED",
      title: `New expense in ${membership.trip.name}`,
      body: `${user.name} added "${expense.title}" (${formatNotificationAmount(expense.amountMinor, expense.currency)})`,
      href: `/trips/${tripId}`,
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      idempotencyKeyFromBody
    ) {
      const { tripId } = await context.params;
      const existing = await prisma.expense.findUnique({
        where: {
          tripId_idempotencyKey: {
            tripId,
            idempotencyKey: idempotencyKeyFromBody,
          },
        },
      });
      if (existing) {
        return NextResponse.json({ expense: existing, deduplicated: true });
      }
    }
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("POST /api/trips/[tripId]/expenses error:", error);
    return NextResponse.json(
      { error: "Failed to create expense" },
      { status: 500 }
    );
  }
}
