import type { TripWithLedger } from "@/lib/services/trip-ledger";
import { formatMinorCurrency } from "@/lib/utils";

/** Plain-text summary for pasting into a group chat. */
export function buildTripSummary({ trip, ledger }: TripWithLedger): string {
  const names = new Map(ledger.balances.map((b) => [b.userId, b.name]));
  const lines = [
    `${trip.name}: hisab`,
    `Total spent: ${formatMinorCurrency(ledger.totalExpenditureMinor, trip.currency)}`,
    "",
  ];
  if (ledger.suggestedTransfers.length === 0) {
    lines.push("Everyone is settled up.");
  } else {
    lines.push("To settle up:");
    for (const t of ledger.suggestedTransfers) {
      lines.push(
        `• ${names.get(t.fromUserId) ?? "Friend"} pays ${names.get(t.toUserId) ?? "Friend"} ${formatMinorCurrency(t.amountMinor, trip.currency)}`,
      );
    }
  }
  return lines.join("\n");
}

export function whatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
