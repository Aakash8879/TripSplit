"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpiQrCard } from "@/components/settlements/upi-qr-card";
import { majorToMinor } from "@/lib/utils";
import type { MemberBalance } from "@/lib/finance/engine";

function AdvanceDialogInner({
  tripId,
  tripName,
  currency,
  members,
  currentUserId,
  defaultHolderId,
  onClose,
}: {
  tripId: string;
  tripName: string;
  currency: string;
  members: MemberBalance[];
  currentUserId: string;
  defaultHolderId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const initialFrom =
    members.find((m) => m.userId !== defaultHolderId)?.userId ??
    members[0]?.userId ??
    "";
  const [fromUserId, setFromUserId] = React.useState(
    currentUserId !== defaultHolderId ? currentUserId : initialFrom,
  );
  const [toUserId, setToUserId] = React.useState(defaultHolderId);
  const [amountStr, setAmountStr] = React.useState("");
  const [note, setNote] = React.useState("Trip pool / advance");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  );

  const holder = members.find((m) => m.userId === toUserId);
  const liveAmountMinor = React.useMemo(() => {
    try {
      const minor = majorToMinor(amountStr);
      return minor > 0 ? minor : 0;
    } catch {
      return 0;
    }
  }, [amountStr]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (fromUserId === toUserId) {
      setError("Sender and pool holder must be different people");
      return;
    }
    if (liveAmountMinor <= 0) {
      setError("Enter a valid positive amount");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/settlements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromUserId,
          toUserId,
          amountMinor: liveAmountMinor,
          currency,
          kind: "ADVANCE",
          note: note.trim() || "Trip pool / advance",
          idempotencyKey,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not record advance");
        return;
      }
      toast.success("Advance / pool deposit recorded");
      onClose();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while recording advance");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Record advance or pool deposit"
      description="Track money collected upfront into a shared kitty or paid before bookings. Updates everyone's credit right away."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative"
          >
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="adv-from">Who sent it?</Label>
            <Select
              id="adv-from"
              value={fromUserId}
              onChange={(e) => setFromUserId(e.target.value)}
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.userId === currentUserId ? `${m.name} (you)` : m.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adv-to">Who is holding it?</Label>
            <Select
              id="adv-to"
              value={toUserId}
              onChange={(e) => setToUserId(e.target.value)}
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.userId === currentUserId ? `${m.name} (you)` : m.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adv-amount">Amount ({currency})</Label>
          <Input
            id="adv-amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="e.g. 3000"
            className="h-12 text-xl font-extrabold tabular-nums"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adv-note">Note (optional)</Label>
          <Input
            id="adv-note"
            placeholder="e.g. Road trip kitty"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {currency.toUpperCase() === "INR" &&
          holder?.upiId &&
          liveAmountMinor > 0 && (
            <UpiQrCard
              upiId={holder.upiId}
              payeeName={holder.name}
              amountMinor={liveAmountMinor}
              currency={currency}
              note={`${tripName} - Pool advance`}
            />
          )}

        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            <Wallet className="h-4 w-4" />
            Record advance
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdvanceDialog({
  open,
  tripId,
  tripName,
  currency,
  members,
  currentUserId,
  defaultHolderId,
  onClose,
}: {
  open: boolean;
  tripId: string;
  tripName: string;
  currency: string;
  members: MemberBalance[];
  currentUserId: string;
  defaultHolderId: string;
  onClose: () => void;
}) {
  if (!open || members.length < 2) return null;
  return (
    <AdvanceDialogInner
      key={`${tripId}-${defaultHolderId}`}
      tripId={tripId}
      tripName={tripName}
      currency={currency}
      members={members}
      currentUserId={currentUserId}
      defaultHolderId={defaultHolderId}
      onClose={onClose}
    />
  );
}
