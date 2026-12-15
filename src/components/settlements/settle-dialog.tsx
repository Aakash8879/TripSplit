"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { formatMinorCurrency, majorToMinor } from "@/lib/utils";

export interface SettleDialogTarget {
  tripId: string;
  tripName: string;
  currency: string;
  fromUser: { id: string; name: string; avatarUrl: string | null };
  toUser: { id: string; name: string; avatarUrl: string | null };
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
  const [amountStr, setAmountStr] = React.useState(
    () => (target.suggestedAmountMinor / 100).toString()
  );
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`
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
          note: note || null,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to record settlement");
        return;
      }
      toast.success("Settlement recorded");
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

  return (
    <Dialog
      open
      onClose={onClose}
      title="Record Settlement"
      description={`${target.tripName} · Supports full or partial payments`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-2">
            <Avatar
              name={target.fromUser.name}
              avatarUrl={target.fromUser.avatarUrl}
              size="sm"
            />
            <span className="text-sm font-medium text-slate-900">
              {target.fromUser.name}
            </span>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <div className="flex items-center gap-2">
            <Avatar
              name={target.toUser.name}
              avatarUrl={target.toUser.avatarUrl}
              size="sm"
            />
            <span className="text-sm font-medium text-slate-900">
              {target.toUser.name}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="settle-amount">
              Amount ({target.currency})
            </Label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setAmountStr((target.suggestedAmountMinor / 200).toFixed(2))
                }
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                50%
              </button>
              <button
                type="button"
                onClick={() =>
                  setAmountStr((target.suggestedAmountMinor / 100).toString())
                }
                className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                Full ({formatMinorCurrency(target.suggestedAmountMinor, target.currency)})
              </button>
            </div>
          </div>
          <Input
            id="settle-amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            className="tabular-nums font-medium"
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

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? "Recording..." : "Mark as Paid"}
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
