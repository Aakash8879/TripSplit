"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { haptic } from "@/lib/haptics";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { UpiQrCard } from "@/components/settlements/upi-qr-card";
import { formatMinorCurrency, majorToMinor } from "@/lib/utils";

export interface SettleDialogTarget {
  tripId: string;
  tripName: string;
  currency: string;
  currentUserId?: string;
  fromUser: {
    id: string;
    name: string;
    avatarUrl: string | null;
    upiId?: string | null;
  };
  toUser: {
    id: string;
    name: string;
    avatarUrl: string | null;
    upiId?: string | null;
    isGuest?: boolean;
  };
  suggestedAmountMinor: number;
}

function SettleDialogInner({
  target,
  onClose,
  onSuccess,
}: {
  target: SettleDialogTarget;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [amountStr, setAmountStr] = React.useState(() =>
    (target.suggestedAmountMinor / 100).toString(),
  );
  const [note, setNote] = React.useState("");
  const canRequestConfirmation =
    Boolean(target.currentUserId) &&
    target.fromUser.id === target.currentUserId &&
    !target.toUser.isGuest;
  const [requireConfirmation, setRequireConfirmation] = React.useState(
    canRequestConfirmation,
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (error) haptic("error");
  }, [error]);
  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let amountMinor = 0;
    try {
      amountMinor = majorToMinor(amountStr);
    } catch {
      setError("Enter a valid positive amount");
      return;
    }
    if (amountMinor <= 0) {
      setError("Amount must be greater than zero");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${target.tripId}/settlements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromUserId: target.fromUser.id,
          toUserId: target.toUser.id,
          amountMinor,
          currency: target.currency,
          requireConfirmation: canRequestConfirmation ? requireConfirmation : false,
          note: note || null,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to record settlement");
        return;
      }
      haptic("success");
      toast.success(
        canRequestConfirmation && requireConfirmation
          ? `Sent — waiting for ${target.toUser.name} to confirm`
          : "Payment recorded",
      );
      onClose();
      onSuccess?.();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while recording settlement");
    } finally {
      setSubmitting(false);
    }
  }

  const liveAmountMinor = React.useMemo(() => {
    try {
      const parsed = majorToMinor(amountStr);
      return parsed > 0 ? parsed : target.suggestedAmountMinor;
    } catch {
      return target.suggestedAmountMinor;
    }
  }, [amountStr, target.suggestedAmountMinor]);

  const showUpi =
    target.currency.toUpperCase() === "INR" && Boolean(target.toUser.upiId);

  return (
    <Dialog
      open
      onClose={onClose}
      title="Mark as paid"
      description={`${target.tripName}. You can record part of it too.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl border border-border bg-muted/60 p-3.5">
          <div className="flex items-center gap-2">
            <Avatar
              name={target.fromUser.name}
              avatarUrl={target.fromUser.avatarUrl}
              size="sm"
            />
            <span className="font-semibold">{target.fromUser.name}</span>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
          <div className="flex items-center gap-2">
            <Avatar
              name={target.toUser.name}
              avatarUrl={target.toUser.avatarUrl}
              size="sm"
            />
            <span className="font-semibold">{target.toUser.name}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="settle-amount">Amount ({target.currency})</Label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setAmountStr((target.suggestedAmountMinor / 200).toFixed(2))
                }
                className="rounded-md bg-muted px-2.5 py-1 text-xs font-bold hover:bg-skeleton cursor-pointer"
              >
                Half
              </button>
              <button
                type="button"
                onClick={() =>
                  setAmountStr((target.suggestedAmountMinor / 100).toString())
                }
                className="rounded-md bg-muted px-2.5 py-1 text-xs font-bold tabular-nums hover:bg-skeleton cursor-pointer"
              >
                Full (
                {formatMinorCurrency(
                  target.suggestedAmountMinor,
                  target.currency,
                )}
                )
              </button>
            </div>
          </div>
          <Input
            id="settle-amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            className="h-14 text-2xl font-extrabold tabular-nums sm:text-2xl"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settle-note">Note (optional)</Label>
          <Input
            id="settle-note"
            placeholder="e.g. Paid via UPI"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {showUpi && target.toUser.upiId ? (
          <UpiQrCard
            upiId={target.toUser.upiId}
            payeeName={target.toUser.name}
            amountMinor={liveAmountMinor}
            currency={target.currency}
            note={`${target.tripName} - Put Hisab`}
          />
        ) : target.currency.toUpperCase() === "INR" ? (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            {target.toUser.name} hasn&apos;t added a UPI ID yet. Add one in the
            sidebar QR icon to get paid with 1-tap UPI links &amp; QR.
          </p>
        ) : null}

        {canRequestConfirmation && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-3 py-2.5 text-xs">
            <input
              type="checkbox"
              checked={requireConfirmation}
              onChange={(e) => setRequireConfirmation(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-foreground"
            />
            <span>
              <span className="block font-bold text-foreground">
                Wait for {target.toUser.name} to confirm receipt
              </span>
              <span className="text-muted-foreground">
                Balance clears as soon as {target.toUser.name} clicks &ldquo;Confirm
                received&rdquo;.
              </span>
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            <CheckCircle2 className="h-4 w-4" />
            Mark as paid
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function SettleDialog({
  target,
  onClose,
  onSuccess,
}: {
  target: SettleDialogTarget | null;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  if (!target) return null;
  return (
    <SettleDialogInner
      key={`${target.tripId}-${target.fromUser.id}-${target.toUser.id}-${target.suggestedAmountMinor}`}
      target={target}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
