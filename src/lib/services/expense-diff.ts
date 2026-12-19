import { formatMinorCurrency } from "@/lib/utils";

interface ExpenseDiffSnapshot {
  title: string;
  amountMinor: number;
  currency: string;
  category: string;
  splitMethod: string;
  expenseDate: Date;
  receiptUrl: string | null;
  payers: Array<{ userId: string; amountPaidMinor: number }>;
  splits: Array<{ userId: string; amountOwedMinor: number }>;
}

export function buildExpenseUpdateDiff(
  before: ExpenseDiffSnapshot,
  after: ExpenseDiffSnapshot,
  nameByUserId: Map<string, string>
): { changes: string[]; summary: string } {
  const changes: string[] = [];

  if (before.title !== after.title) {
    changes.push(`Title: "${before.title}" → "${after.title}"`);
  }

  if (before.amountMinor !== after.amountMinor) {
    changes.push(
      `Amount: ${formatMinorCurrency(before.amountMinor, before.currency)} → ${formatMinorCurrency(after.amountMinor, after.currency)}`
    );
  }

  if (before.category !== after.category) {
    changes.push(`Category: ${before.category} → ${after.category}`);
  }

  if (
    before.expenseDate.toISOString().slice(0, 10) !==
    after.expenseDate.toISOString().slice(0, 10)
  ) {
    changes.push(
      `Date: ${before.expenseDate.toISOString().slice(0, 10)} → ${after.expenseDate.toISOString().slice(0, 10)}`
    );
  }

  if ((before.receiptUrl ?? null) !== (after.receiptUrl ?? null)) {
    if (!before.receiptUrl && after.receiptUrl) {
      changes.push("Receipt attached");
    } else if (before.receiptUrl && !after.receiptUrl) {
      changes.push("Receipt removed");
    } else {
      changes.push("Receipt replaced");
    }
  }

  const payerSig = (list: ExpenseDiffSnapshot["payers"]) =>
    [...list]
      .sort((a, b) => a.userId.localeCompare(b.userId))
      .map((p) => `${p.userId}:${p.amountPaidMinor}`)
      .join(",");

  if (payerSig(before.payers) !== payerSig(after.payers)) {
    const label = (list: ExpenseDiffSnapshot["payers"]) =>
      list.map((p) => nameByUserId.get(p.userId) ?? "Friend").join(" & ");
    changes.push(`Paid by: ${label(before.payers)} → ${label(after.payers)}`);
  }

  const splitSig = (list: ExpenseDiffSnapshot["splits"]) =>
    [...list]
      .sort((a, b) => a.userId.localeCompare(b.userId))
      .map((s) => `${s.userId}:${s.amountOwedMinor}`)
      .join(",");

  if (
    before.splitMethod !== after.splitMethod ||
    splitSig(before.splits) !== splitSig(after.splits)
  ) {
    const beforeSet = new Set(before.splits.map((s) => s.userId));
    const afterSet = new Set(after.splits.map((s) => s.userId));
    const added = [...afterSet]
      .filter((id) => !beforeSet.has(id))
      .map((id) => nameByUserId.get(id) ?? "Friend");
    const removed = [...beforeSet]
      .filter((id) => !afterSet.has(id))
      .map((id) => nameByUserId.get(id) ?? "Friend");

    if (added.length > 0) {
      changes.push(`Added to split: ${added.join(", ")}`);
    }
    if (removed.length > 0) {
      changes.push(`Removed from split: ${removed.join(", ")}`);
    }
    if (
      added.length === 0 &&
      removed.length === 0 &&
      before.amountMinor === after.amountMinor
    ) {
      changes.push(`Split updated (${after.splitMethod})`);
    }
  }

  const summary =
    changes.length > 0
      ? `updated "${after.title}" (${changes.slice(0, 2).join(" · ")})`
      : `updated expense "${after.title}"`;

  return { changes, summary };
}
