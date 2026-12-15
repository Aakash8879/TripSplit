import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import { calculateSplits, validatePayers } from "@/lib/finance/engine";
import { safeReceiptUrlSchema } from "@/lib/validation";

const expenseSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  amountMinor: z.number().int().positive("Amount must be greater than zero"),
  currency: z.string().trim().length(3).optional(),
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
  splitMethod: z.enum(["EQUAL", "EXACT", "PERCENTAGE", "UNEQUAL"]),
  expenseDate: z.string().min(1, "Expense date is required"),
  receiptUrl: safeReceiptUrlSchema,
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
      })
    )
    .min(1, "At least one participant is required"),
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
    if (d.currency && d.currency.toUpperCase() !== tripCurrency) {
      return NextResponse.json(
        { error: `This trip uses ${tripCurrency}. Amounts must be entered in ${tripCurrency}.` },
        { status: 400 }
      );
    }
    idempotencyKeyFromBody = d.idempotencyKey;

    // Duplicate submission protection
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

    // Verify all payers & participants belong to the trip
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

    // Server-side financial validation & split calculation
    let validatedPayers;
    let calculatedSplits;
    try {
      validatedPayers = validatePayers(d.amountMinor, d.payers);
      calculatedSplits = calculateSplits({
        totalAmountMinor: d.amountMinor,
        splitMethod: d.splitMethod,
        participants: d.participants,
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

    const expenseDate = new Date(d.expenseDate);
    if (Number.isNaN(expenseDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid expense date" },
        { status: 400 }
      );
    }

    const expense = await prisma.$transaction(async (tx) => {
      const created = await tx.expense.create({
        data: {
          tripId,
          title: d.title,
          description: d.description || null,
          amountMinor: d.amountMinor,
          currency: tripCurrency,
          category: d.category,
          splitMethod: d.splitMethod,
          expenseDate,
          receiptUrl: d.receiptUrl || null,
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
            })),
          },
        },
        include: {
          payers: true,
          splits: true,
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
