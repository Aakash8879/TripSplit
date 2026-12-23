import { normalizeUpiId, isValidUpiId } from "@/lib/upi";
import { formatMinorCurrency } from "@/lib/utils";

export interface ReminderInput {
  /** The friend who owes money. */
  debtorName: string;
  amountMinor: number;
  currency: string;
  tripName: string;
  /** Your UPI ID, so they can pay without asking for it. */
  upiId?: string | null;
  /** Link to the trip. Leave out for guests, who can't sign in to open it. */
  tripUrl?: string | null;
}

/** A friendly nudge, written the way you'd text a friend. */
export function buildReminderText({
  debtorName,
  amountMinor,
  currency,
  tripName,
  upiId,
  tripUrl,
}: ReminderInput): string {
  const firstName = debtorName.trim().split(/\s+/)[0] || "there";
  const amount = formatMinorCurrency(amountMinor, currency);
  const lines = [
    `Hi ${firstName}, a quick reminder from ${tripName}: you owe me ${amount}.`,
  ];
  const upi = normalizeUpiId(upiId);
  if (upi && isValidUpiId(upi) && currency.toUpperCase() === "INR") {
    lines.push(`You can pay me on UPI: ${upi}`);
  }
  if (tripUrl) lines.push(`Details: ${tripUrl}`);
  lines.push("(sent from Put Hisab)");
  return lines.join("\n");
}

/**
 * Opens WhatsApp with the message ready and lets you pick the chat. wa.me
 * opens the WhatsApp app on phones and WhatsApp Web on computers.
 */
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
