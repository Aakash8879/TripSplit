-- Add PENDING status for 2-step settlement confirmation and Trip.isLocked for final settlement lock.
ALTER TYPE "SettlementStatus" ADD VALUE 'PENDING';

ALTER TABLE "Trip" ADD COLUMN "isLocked" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Settlement" ADD COLUMN "confirmedAt" TIMESTAMP(3);
ALTER TABLE "Settlement" ADD COLUMN "confirmedById" TEXT;
