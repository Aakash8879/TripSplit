"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Check, Copy, ExternalLink, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildUpiPayUrl } from "@/lib/upi";
import { formatMinorCurrency } from "@/lib/utils";

export function UpiQrCard({
  upiId,
  payeeName,
  amountMinor,
  currency,
  note,
}: {
  upiId: string;
  payeeName: string;
  amountMinor: number;
  currency: string;
  note?: string;
}) {
  const [qrEntry, setQrEntry] = React.useState<{
    url: string;
    dataUrl: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const upiUrl = React.useMemo(
    () =>
      buildUpiPayUrl({
        upiId,
        payeeName,
        amountMinor,
        currency,
        note,
      }),
    [upiId, payeeName, amountMinor, currency, note]
  );

  React.useEffect(() => {
    if (!upiUrl) return;
    let cancelled = false;
    QRCode.toDataURL(upiUrl, {
      width: 240,
      margin: 2,
      color: { dark: "#111827", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrEntry({ url: upiUrl, dataUrl });
      })
      .catch(() => {
        if (!cancelled) setQrEntry(null);
      });
    return () => {
      cancelled = true;
    };
  }, [upiUrl]);

  const qrDataUrl = upiUrl && qrEntry?.url === upiUrl ? qrEntry.dataUrl : null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  if (!upiUrl) return null;

  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold">
          <QrCode className="h-4 w-4 text-sign" aria-hidden="true" />
          <span>Pay {payeeName} via UPI</span>
        </div>
        <span className="text-sm font-extrabold tabular-nums">
          {formatMinorCurrency(amountMinor, currency)}
        </span>
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center">
        {qrDataUrl && (
          <div className="shrink-0 rounded-xl border border-border bg-white p-2 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`UPI QR code to pay ${payeeName}`}
              className="h-32 w-32"
            />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
          <div>
            <p className="text-xs font-medium text-muted-foreground">UPI ID</p>
            <div className="mt-0.5 flex items-center justify-center gap-1.5 sm:justify-start">
              <code className="truncate rounded bg-background px-2 py-0.5 text-sm font-semibold">
                {upiId}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                aria-label="Copy UPI ID"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-positive" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>

          <Button asChild size="sm" variant="secondary" className="w-full sm:w-auto">
            <a href={upiUrl}>
              <ExternalLink className="h-3.5 w-3.5" />
              Open UPI app
            </a>
          </Button>
          <p className="text-xs text-muted-foreground">
            Scan QR or tap to pay, then click &ldquo;Mark as paid&rdquo; below.
          </p>
        </div>
      </div>
    </div>
  );
}
