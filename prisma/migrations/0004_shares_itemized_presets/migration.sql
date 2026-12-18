-- Add SHARES and ITEMIZED split methods, itemized bill tables, and saved split presets.
ALTER TYPE "SplitMethod" ADD VALUE 'SHARES';
ALTER TYPE "SplitMethod" ADD VALUE 'ITEMIZED';

ALTER TABLE "Expense" ADD COLUMN "taxMinor" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Expense" ADD COLUMN "discountMinor" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ExpenseSplit" ADD COLUMN "shareWeightUnits" INTEGER;

CREATE TABLE "ExpenseItem" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExpenseItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExpenseItemAssignee" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "ExpenseItemAssignee_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SplitPreset" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SplitPreset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SplitPresetMember" (
    "id" TEXT NOT NULL,
    "presetId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 100,

    CONSTRAINT "SplitPresetMember_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ExpenseItem_expenseId_idx" ON "ExpenseItem"("expenseId");

CREATE UNIQUE INDEX "ExpenseItemAssignee_itemId_userId_key" ON "ExpenseItemAssignee"("itemId", "userId");
CREATE INDEX "ExpenseItemAssignee_userId_idx" ON "ExpenseItemAssignee"("userId");

CREATE UNIQUE INDEX "SplitPreset_tripId_name_key" ON "SplitPreset"("tripId", "name");
CREATE INDEX "SplitPreset_tripId_idx" ON "SplitPreset"("tripId");

CREATE UNIQUE INDEX "SplitPresetMember_presetId_userId_key" ON "SplitPresetMember"("presetId", "userId");
CREATE INDEX "SplitPresetMember_userId_idx" ON "SplitPresetMember"("userId");

ALTER TABLE "ExpenseItem" ADD CONSTRAINT "ExpenseItem_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExpenseItemAssignee" ADD CONSTRAINT "ExpenseItemAssignee_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ExpenseItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExpenseItemAssignee" ADD CONSTRAINT "ExpenseItemAssignee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SplitPreset" ADD CONSTRAINT "SplitPreset_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SplitPresetMember" ADD CONSTRAINT "SplitPresetMember_presetId_fkey" FOREIGN KEY ("presetId") REFERENCES "SplitPreset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SplitPresetMember" ADD CONSTRAINT "SplitPresetMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
