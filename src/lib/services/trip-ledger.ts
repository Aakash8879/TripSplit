import { prisma } from "@/lib/prisma";
import {
  calculateTripLedger,
  type TripLedgerResult,
  type MemberBalance,
  type SuggestedTransfer,
} from "@/lib/finance/engine";

export interface TripWithLedger {
  trip: {
    id: string;
    name: string;
    destination: string;
    description: string | null;
    startDate: Date;
    endDate: Date;
    budgetMinor: number | null;
    currency: string;
    isArchived: boolean;
    isLocked: boolean;
    createdById: string;
    createdAt: Date;
  };
  ledger: TripLedgerResult;
  expenses: Array<{
    id: string;
    title: string;
    description: string | null;
    amountMinor: number;
    currency: string;
    originalAmountMinor: number | null;
    originalCurrency: string | null;
    fxRateMicros: number | null;
    category: string;
    splitMethod: string;
    expenseDate: Date;
    receiptUrl: string | null;
    taxMinor: number;
    discountMinor: number;
    isFlagged: boolean;
    flagReason: string | null;
    flaggedAt: Date | null;
    flaggedBy: { id: string; name: string } | null;
    createdAt: Date;
    createdBy: { id: string; name: string };
    payers: Array<{
      userId: string;
      amountPaidMinor: number;
      user: { id: string; name: string; avatarUrl: string | null };
    }>;
    participants: Array<{
      userId: string;
      user: { id: string; name: string; avatarUrl: string | null };
    }>;
    splits: Array<{
      userId: string;
      amountOwedMinor: number;
      percentageBps: number | null;
      shareWeightUnits: number | null;
      user: { id: string; name: string; avatarUrl: string | null };
    }>;
    items: Array<{
      id: string;
      name: string;
      amountMinor: number;
      sortOrder: number;
      assignees: Array<{ userId: string }>;
    }>;
  }>;
  presets: Array<{
    id: string;
    name: string;
    members: Array<{ userId: string; weight: number }>;
  }>;
  settlements: Array<{
    id: string;
    fromUserId: string;
    toUserId: string;
    amountMinor: number;
    currency: string;
    kind: string;
    status: string;
    note: string | null;
    settledAt: Date;
    confirmedAt: Date | null;
    fromUser: { id: string; name: string; avatarUrl: string | null };
    toUser: { id: string; name: string; avatarUrl: string | null };
  }>;
  activityLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    summary: string;
    metadataJson: string | null;
    createdAt: Date;
    actor: { id: string; name: string };
  }>;
}

export async function getTripWithLedger(
  tripId: string,
  requireActiveMemberUserId?: string,
): Promise<TripWithLedger | null> {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              avatarUrl: true,
              isGuest: true,
              upiId: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
      expenses: {
        where: { isDeleted: false },
        include: {
          createdBy: { select: { id: true, name: true } },
          flaggedBy: { select: { id: true, name: true } },
          payers: {
            include: {
              user: { select: { id: true, name: true, avatarUrl: true } },
            },
          },
          participants: {
            include: {
              user: { select: { id: true, name: true, avatarUrl: true } },
            },
          },
            splits: {
              include: {
                user: { select: { id: true, name: true, avatarUrl: true } },
              },
            },
            items: {
              include: {
                assignees: { select: { userId: true } },
              },
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
        },
        splitPresets: {
          include: {
            members: { select: { userId: true, weight: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      settlements: {
        include: {
          fromUser: { select: { id: true, name: true, avatarUrl: true } },
          toUser: { select: { id: true, name: true, avatarUrl: true } },
        },
        orderBy: { settledAt: "desc" },
      },
      activityLogs: {
        include: {
          actor: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      },
    },
  });

  if (!trip) return null;

  if (
    requireActiveMemberUserId &&
    !trip.members.some(
      (m) => m.userId === requireActiveMemberUserId && m.status === "ACTIVE",
    )
  ) {
    return null;
  }

  const ledger = calculateTripLedger(
    trip.members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      username: m.user.username ?? "",
      avatarUrl: m.user.avatarUrl,
      status: m.status,
      isGuest: m.user.isGuest,
      upiId: m.user.upiId,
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
    })),
  );

  return {
    trip: {
      id: trip.id,
      name: trip.name,
      destination: trip.destination,
      description: trip.description,
      startDate: trip.startDate,
      endDate: trip.endDate,
      budgetMinor: trip.budgetMinor,
      currency: trip.currency,
      isArchived: trip.isArchived,
      isLocked: trip.isLocked,
      createdById: trip.createdById,
      createdAt: trip.createdAt,
    },
    ledger,
    expenses: trip.expenses,
    presets: trip.splitPresets,
    settlements: trip.settlements,
    activityLogs: trip.activityLogs,
  };
}

/** Money totals for one currency. Amounts in different currencies are never added together. */
export interface CurrencyTotals {
  currency: string;
  spentMinor: number;
  iPaidMinor: number;
  myShareMinor: number;
  iOweMinor: number;
  owedToMeMinor: number;
}

export interface UserDashboardSummary {
  totalTrips: number;
  activeTripsCount: number;
  /** One entry per currency in use, most recent trip first. */
  totalsByCurrency: CurrencyTotals[];
  trips: Array<{
    id: string;
    name: string;
    destination: string;
    startDate: Date;
    endDate: Date;
    budgetMinor: number | null;
    currency: string;
    isArchived: boolean;
    isOwner: boolean;
    memberCount: number;
    totalExpenditureMinor: number;
    myNetBalanceMinor: number;
    members: Array<{ id: string; name: string; avatarUrl: string | null }>;
  }>;
  recentExpenses: Array<{
    id: string;
    tripId: string;
    tripName: string;
    title: string;
    amountMinor: number;
    currency: string;
    originalAmountMinor: number | null;
    originalCurrency: string | null;
    fxRateMicros: number | null;
    category: string;
    expenseDate: Date;
    paidByNames: string[];
  }>;
  outstandingTransfers: Array<{
    tripId: string;
    tripName: string;
    currency: string;
    transfer: SuggestedTransfer;
    fromUser: {
      id: string;
      name: string;
      avatarUrl: string | null;
      upiId?: string | null;
      isGuest?: boolean;
    };
    toUser: {
      id: string;
      name: string;
      avatarUrl: string | null;
      upiId?: string | null;
      isGuest?: boolean;
    };
  }>;
  categoryBreakdown: Array<{
    category: string;
    currency: string;
    amountMinor: number;
  }>;
  tripSpendBreakdown: Array<{
    name: string;
    amountMinor: number;
  }>;
  perFriendNet: Array<{
    userId: string;
    name: string;
    avatarUrl: string | null;
    netMinor: number;
    tripId: string;
    tripName: string;
    currency: string;
  }>;
  recentSettlements: Array<{
    id: string;
    tripId: string;
    tripName: string;
    amountMinor: number;
    currency: string;
    kind: string;
    status: string;
    note: string | null;
    settledAt: Date;
    canReverse: boolean;
    fromUser: { id: string; name: string; avatarUrl: string | null };
    toUser: { id: string; name: string; avatarUrl: string | null };
  }>;
}

export async function getUserDashboardSummary(
  userId: string,
): Promise<UserDashboardSummary> {
  const memberships = await prisma.tripMember.findMany({
    where: {
      userId,
      status: "ACTIVE",
    },
    include: {
      trip: {
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  avatarUrl: true,
                  isGuest: true,
                  upiId: true,
                },
              },
            },
          },
          expenses: {
            where: { isDeleted: false },
            include: {
              payers: true,
              splits: true,
            },
            orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
          },
          settlements: true,
        },
      },
    },
    orderBy: {
      trip: { startDate: "desc" },
    },
  });

  const currencyTotals = new Map<string, CurrencyTotals>();
  const categoryTotals = new Map<
    string,
    { category: string; currency: string; amountMinor: number }
  >();
  const tripSummaries: UserDashboardSummary["trips"] = [];
  const allRecentExpenses: UserDashboardSummary["recentExpenses"] = [];
  const outstandingTransfers: UserDashboardSummary["outstandingTransfers"] = [];
  const perFriendNet: UserDashboardSummary["perFriendNet"] = [];
  const allSettlements: UserDashboardSummary["recentSettlements"] = [];

  for (const m of memberships) {
    const trip = m.trip;
    const ledger = calculateTripLedger(
      trip.members.map((tm) => ({
        userId: tm.userId,
        name: tm.user.name,
        username: tm.user.username ?? "",
        avatarUrl: tm.user.avatarUrl,
        status: tm.status,
        isGuest: tm.user.isGuest,
        upiId: tm.user.upiId,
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
      })),
    );

    const totals = currencyTotals.get(trip.currency) ?? {
      currency: trip.currency,
      spentMinor: 0,
      iPaidMinor: 0,
      myShareMinor: 0,
      iOweMinor: 0,
      owedToMeMinor: 0,
    };
    currencyTotals.set(trip.currency, totals);
    totals.spentMinor += ledger.totalExpenditureMinor;

    const myBalance: MemberBalance | undefined = ledger.balances.find(
      (b) => b.userId === userId,
    );

    if (myBalance) {
      totals.iPaidMinor += myBalance.totalPaidMinor;
      totals.myShareMinor += myBalance.totalShareMinor;
      if (myBalance.netBalanceMinor > 0) {
        totals.owedToMeMinor += myBalance.netBalanceMinor;
      } else if (myBalance.netBalanceMinor < 0) {
        totals.iOweMinor += Math.abs(myBalance.netBalanceMinor);
      }
    }

    const userLookup = new Map(
      trip.members.map((tm) => [
        tm.userId,
        {
          id: tm.user.id,
          name: tm.user.name,
          avatarUrl: tm.user.avatarUrl,
          upiId: tm.user.upiId,
          isGuest: tm.user.isGuest,
        },
      ]),
    );

    for (const t of ledger.suggestedTransfers) {
      const fromUser = userLookup.get(t.fromUserId) ?? {
        id: t.fromUserId,
        name: "Friend",
        avatarUrl: null,
      };
      const toUser = userLookup.get(t.toUserId) ?? {
        id: t.toUserId,
        name: "Friend",
        avatarUrl: null,
      };

      outstandingTransfers.push({
        tripId: trip.id,
        tripName: trip.name,
        currency: trip.currency,
        transfer: t,
        fromUser,
        toUser,
      });

      if (t.fromUserId === userId) {
        perFriendNet.push({
          userId: toUser.id,
          name: toUser.name,
          avatarUrl: toUser.avatarUrl,
          netMinor: -t.amountMinor,
          tripId: trip.id,
          tripName: trip.name,
          currency: trip.currency,
        });
      } else if (t.toUserId === userId) {
        perFriendNet.push({
          userId: fromUser.id,
          name: fromUser.name,
          avatarUrl: fromUser.avatarUrl,
          netMinor: t.amountMinor,
          tripId: trip.id,
          tripName: trip.name,
          currency: trip.currency,
        });
      }
    }

    for (const exp of trip.expenses) {
      const categoryKey = `${exp.currency}:${exp.category}`;
      categoryTotals.set(categoryKey, {
        category: exp.category,
        currency: exp.currency,
        amountMinor:
          (categoryTotals.get(categoryKey)?.amountMinor ?? 0) + exp.amountMinor,
      });
      allRecentExpenses.push({
        id: exp.id,
        tripId: trip.id,
        tripName: trip.name,
        title: exp.title,
        amountMinor: exp.amountMinor,
        currency: exp.currency,
        originalAmountMinor: exp.originalAmountMinor,
        originalCurrency: exp.originalCurrency,
        fxRateMicros: exp.fxRateMicros,
        category: exp.category,
        expenseDate: exp.expenseDate,
        paidByNames: exp.payers.map(
          (p) => userLookup.get(p.userId)?.name ?? "Friend",
        ),
      });
    }

    const isOwner = m.role === "OWNER";
    for (const s of trip.settlements) {
      allSettlements.push({
        id: s.id,
        tripId: trip.id,
        tripName: trip.name,
        amountMinor: s.amountMinor,
        currency: s.currency,
        kind: s.kind,
        status: s.status,
        note: s.note,
        settledAt: s.settledAt,
        canReverse: isOwner,
        fromUser: userLookup.get(s.fromUserId) ?? {
          id: s.fromUserId,
          name: "Former Member",
          avatarUrl: null,
        },
        toUser: userLookup.get(s.toUserId) ?? {
          id: s.toUserId,
          name: "Former Member",
          avatarUrl: null,
        },
      });
    }

    tripSummaries.push({
      id: trip.id,
      name: trip.name,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      budgetMinor: trip.budgetMinor,
      currency: trip.currency,
      isArchived: trip.isArchived,
      isOwner: m.role === "OWNER",
      memberCount: trip.members.filter((tm) => tm.status === "ACTIVE").length,
      totalExpenditureMinor: ledger.totalExpenditureMinor,
      myNetBalanceMinor: myBalance?.netBalanceMinor ?? 0,
      members: trip.members
        .filter((tm) => tm.status === "ACTIVE")
        .map((tm) => ({
          id: tm.user.id,
          name: tm.user.name,
          avatarUrl: tm.user.avatarUrl,
        })),
    });
  }

  allRecentExpenses.sort(
    (a, b) =>
      new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime(),
  );

  allSettlements.sort(
    (a, b) => new Date(b.settledAt).getTime() - new Date(a.settledAt).getTime(),
  );

  const categoryBreakdown = Array.from(categoryTotals.values()).sort(
    (a, b) => b.amountMinor - a.amountMinor,
  );

  const tripSpendBreakdown = tripSummaries
    .filter((t) => t.totalExpenditureMinor > 0)
    .slice(0, 6)
    .map((t) => ({
      name: t.name,
      amountMinor: t.totalExpenditureMinor,
    }));

  return {
    totalTrips: tripSummaries.length,
    activeTripsCount: tripSummaries.filter((t) => !t.isArchived).length,
    totalsByCurrency: Array.from(currencyTotals.values()),
    trips: tripSummaries,
    recentExpenses: allRecentExpenses.slice(0, 8),
    outstandingTransfers,
    categoryBreakdown,
    tripSpendBreakdown,
    perFriendNet,
    recentSettlements: allSettlements.slice(0, 40),
  };
}
