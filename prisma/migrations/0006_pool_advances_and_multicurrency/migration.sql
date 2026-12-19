-- Add SettlementKind (SETTLEMENT vs ADVANCE/pool deposit) and multi-currency FX fields on Expense.
CREATE TYPE "SettlementKind" AS ENUM ('SETTLEMENT', 'ADVANCE');

ALTER TABLE "Settlement" ADD COLUMN "kind" "SettlementKind" NOT NULL DEFAULT 'SETTLEMENT';

ALTER TABLE "Expense" ADD COLUMN "originalAmountMinor" INTEGER;
ALTER TABLE "Expense" ADD COLUMN "originalCurrency" TEXT;
ALTER TABLE "Expense" ADD COLUMN "fxRateMicros" INTEGER;
