const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

export function normalizeUpiId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function isValidUpiId(raw: string): boolean {
  return UPI_VPA_REGEX.test(raw.trim());
}

export interface BuildUpiPayUrlInput {
  upiId: string | null | undefined;
  payeeName: string;
  amountMinor: number;
  currency: string;
  note?: string | null;
}

/**
 * Builds an NPCI-compliant `upi://pay` URI for INR transfers.
 * Uses percent-encoding (`%20` instead of `+`) for compatibility across UPI apps.
 */
export function buildUpiPayUrl({
  upiId,
  payeeName,
  amountMinor,
  currency,
  note,
}: BuildUpiPayUrlInput): string | null {
  const pa = normalizeUpiId(upiId);
  if (!pa || !isValidUpiId(pa)) return null;
  if (currency.toUpperCase() !== "INR") return null;
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) return null;

  const pn = (payeeName.trim() || "Friend").slice(0, 50);
  const am = (amountMinor / 100).toFixed(2);
  const tn = (note?.trim() || "Put Hisab trip settlement").slice(0, 80);

  const params = [
    `pa=${encodeURIComponent(pa)}`,
    `pn=${encodeURIComponent(pn)}`,
    `am=${encodeURIComponent(am)}`,
    `cu=INR`,
    `tn=${encodeURIComponent(tn)}`,
  ];
  return `upi://pay?${params.join("&")}`;
}
