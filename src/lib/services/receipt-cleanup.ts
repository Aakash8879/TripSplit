import type { Prisma } from "@prisma/client";

const INTERNAL_RECEIPT_REGEX =
  /^\/api\/trips\/([a-zA-Z0-9_-]+)\/receipts\/([a-zA-Z0-9_-]+)$/;

/**
 * Deletes an internal ReceiptImage binary row if it is no longer referenced
 * by any non-deleted expense on the trip.
 */
export async function cleanupOrphanedReceipt(
  tx: Prisma.TransactionClient,
  tripId: string,
  receiptUrl: string | null | undefined
): Promise<void> {
  if (!receiptUrl) return;
  const match = INTERNAL_RECEIPT_REGEX.exec(receiptUrl);
  if (!match || match[1] !== tripId) return;
  const receiptId = match[2];

  const remainingRefs = await tx.expense.count({
    where: {
      tripId,
      isDeleted: false,
      receiptUrl,
    },
  });

  if (remainingRefs === 0) {
    await tx.receiptImage.deleteMany({
      where: { id: receiptId, tripId },
    });
  }
}
