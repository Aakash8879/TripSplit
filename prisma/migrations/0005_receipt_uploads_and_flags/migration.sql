-- Add ReceiptImage binary store and expense flagging fields.
ALTER TABLE "Expense" ADD COLUMN "isFlagged" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Expense" ADD COLUMN "flagReason" TEXT;
ALTER TABLE "Expense" ADD COLUMN "flaggedAt" TIMESTAMP(3);
ALTER TABLE "Expense" ADD COLUMN "flaggedById" TEXT;

CREATE TABLE "ReceiptImage" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceiptImage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReceiptImage_tripId_idx" ON "ReceiptImage"("tripId");

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_flaggedById_fkey" FOREIGN KEY ("flaggedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ReceiptImage" ADD CONSTRAINT "ReceiptImage_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReceiptImage" ADD CONSTRAINT "ReceiptImage_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
