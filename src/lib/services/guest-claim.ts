import type { Prisma } from "@prisma/client";

export interface ClaimGuestResult {
  claimedGuestName: string | null;
}

/**
 * Transfers a guest member's trip membership, expense payments/participations/splits,
 * and settlements on a single trip to a real authenticated user inside an open transaction.
 */
export async function claimGuestMemberInTrip(
  tx: Prisma.TransactionClient,
  {
    tripId,
    guestUserId,
    targetUserId,
  }: {
    tripId: string;
    guestUserId: string;
    targetUserId: string;
  }
): Promise<ClaimGuestResult> {
  if (guestUserId === targetUserId) {
    return { claimedGuestName: null };
  }

  const guestMembership = await tx.tripMember.findUnique({
    where: { tripId_userId: { tripId, userId: guestUserId } },
    include: {
      user: { select: { id: true, name: true, isGuest: true, upiId: true } },
    },
  });

  if (!guestMembership || !guestMembership.user.isGuest) {
    return { claimedGuestName: null };
  }

  const guestName = guestMembership.user.name;

  // 1. Transfer or merge TripMember
  const targetMembership = await tx.tripMember.findUnique({
    where: { tripId_userId: { tripId, userId: targetUserId } },
  });

  if (targetMembership) {
    if (targetMembership.status !== "ACTIVE") {
      await tx.tripMember.update({
        where: { id: targetMembership.id },
        data: { status: "ACTIVE", leftAt: null },
      });
    }
    await tx.tripMember.delete({ where: { id: guestMembership.id } });
  } else {
    await tx.tripMember.update({
      where: { id: guestMembership.id },
      data: { userId: targetUserId, status: "ACTIVE", leftAt: null },
    });
  }

  // 2. Transfer or merge ExpensePayer rows for this trip
  const guestPayers = await tx.expensePayer.findMany({
    where: { userId: guestUserId, expense: { tripId } },
  });
  for (const gp of guestPayers) {
    const existingTargetPayer = await tx.expensePayer.findUnique({
      where: { expenseId_userId: { expenseId: gp.expenseId, userId: targetUserId } },
    });
    if (existingTargetPayer) {
      await tx.expensePayer.update({
        where: { id: existingTargetPayer.id },
        data: { amountPaidMinor: existingTargetPayer.amountPaidMinor + gp.amountPaidMinor },
      });
      await tx.expensePayer.delete({ where: { id: gp.id } });
    } else {
      await tx.expensePayer.update({
        where: { id: gp.id },
        data: { userId: targetUserId },
      });
    }
  }

  // 3. Transfer or deduplicate ExpenseParticipant rows for this trip
  const guestParticipants = await tx.expenseParticipant.findMany({
    where: { userId: guestUserId, expense: { tripId } },
  });
  for (const gp of guestParticipants) {
    const existingTargetParticipant = await tx.expenseParticipant.findUnique({
      where: { expenseId_userId: { expenseId: gp.expenseId, userId: targetUserId } },
    });
    if (existingTargetParticipant) {
      await tx.expenseParticipant.delete({ where: { id: gp.id } });
    } else {
      await tx.expenseParticipant.update({
        where: { id: gp.id },
        data: { userId: targetUserId },
      });
    }
  }

  // 4. Transfer or merge ExpenseSplit rows for this trip
  const guestSplits = await tx.expenseSplit.findMany({
    where: { userId: guestUserId, expense: { tripId } },
  });
  for (const gs of guestSplits) {
    const existingTargetSplit = await tx.expenseSplit.findUnique({
      where: { expenseId_userId: { expenseId: gs.expenseId, userId: targetUserId } },
    });
    if (existingTargetSplit) {
      const mergedBps =
        existingTargetSplit.percentageBps !== null && gs.percentageBps !== null
          ? existingTargetSplit.percentageBps + gs.percentageBps
          : existingTargetSplit.percentageBps;
      await tx.expenseSplit.update({
        where: { id: existingTargetSplit.id },
        data: {
          amountOwedMinor: existingTargetSplit.amountOwedMinor + gs.amountOwedMinor,
          percentageBps: mergedBps,
        },
      });
      await tx.expenseSplit.delete({ where: { id: gs.id } });
    } else {
      await tx.expenseSplit.update({
        where: { id: gs.id },
        data: { userId: targetUserId },
      });
    }
  }

  // 4b. Transfer or deduplicate ExpenseItemAssignee rows for this trip
  const guestItemAssignees = await tx.expenseItemAssignee.findMany({
    where: { userId: guestUserId, item: { expense: { tripId } } },
  });
  for (const ga of guestItemAssignees) {
    const existingTargetAssignee = await tx.expenseItemAssignee.findUnique({
      where: { itemId_userId: { itemId: ga.itemId, userId: targetUserId } },
    });
    if (existingTargetAssignee) {
      await tx.expenseItemAssignee.delete({ where: { id: ga.id } });
    } else {
      await tx.expenseItemAssignee.update({
        where: { id: ga.id },
        data: { userId: targetUserId },
      });
    }
  }

  // 4c. Transfer or deduplicate SplitPresetMember rows for this trip
  const guestPresetMembers = await tx.splitPresetMember.findMany({
    where: { userId: guestUserId, preset: { tripId } },
  });
  for (const gpm of guestPresetMembers) {
    const existingTargetPresetMember = await tx.splitPresetMember.findUnique({
      where: {
        presetId_userId: { presetId: gpm.presetId, userId: targetUserId },
      },
    });
    if (existingTargetPresetMember) {
      await tx.splitPresetMember.delete({ where: { id: gpm.id } });
    } else {
      await tx.splitPresetMember.update({
        where: { id: gpm.id },
        data: { userId: targetUserId },
      });
    }
  }

  // 5. Transfer Settlement references for this trip.
  // If target and guest settled with each other before claiming, reverse that self-settlement.
  await tx.settlement.updateMany({
    where: { tripId, fromUserId: guestUserId, toUserId: targetUserId },
    data: { fromUserId: targetUserId, status: "REVERSED" },
  });
  await tx.settlement.updateMany({
    where: { tripId, fromUserId: targetUserId, toUserId: guestUserId },
    data: { toUserId: targetUserId, status: "REVERSED" },
  });
  await tx.settlement.updateMany({
    where: { tripId, fromUserId: guestUserId },
    data: { fromUserId: targetUserId },
  });
  await tx.settlement.updateMany({
    where: { tripId, toUserId: guestUserId },
    data: { toUserId: targetUserId },
  });

  // Carry over guest's UPI ID if the claiming user doesn't have one yet
  if (guestMembership.user.upiId) {
    const targetUser = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { upiId: true },
    });
    if (targetUser && !targetUser.upiId) {
      await tx.user.update({
        where: { id: targetUserId },
        data: { upiId: guestMembership.user.upiId },
      });
    }
  }

  // Clear pending guest invitations targeting this guest on this trip
  await tx.invitation.updateMany({
    where: { tripId, guestUserId },
    data: { guestUserId: null },
  });

  // Delete the placeholder guest user if no other trip memberships remain
  const remainingMemberships = await tx.tripMember.count({
    where: { userId: guestUserId },
  });
  if (remainingMemberships === 0) {
    await tx.user.delete({ where: { id: guestUserId } });
  }

  return { claimedGuestName: guestName };
}
