"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function UpiDialogInner({
  onClose,
  initialUpiId,
}: {
  onClose: () => void;
  initialUpiId: string | null;
}) {
  const router = useRouter();
  const [upiId, setUpiId] = React.useState(initialUpiId ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function saveUpiId(nextValue: string | null) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ upiId: nextValue }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save UPI ID");
        return;
      }
      toast.success(nextValue ? "UPI ID saved" : "UPI ID removed");
      onClose();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while saving UPI ID");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void saveUpiId(upiId.trim() || null);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Your UPI ID"
      description="Friends will see a scannable QR code and a 1-tap UPI pay link when settling up with you in INR."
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

        <div className="space-y-1.5">
          <Label htmlFor="profile-upi-id">UPI ID (VPA)</Label>
          <Input
            id="profile-upi-id"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="yourname@okicici"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Works with Google Pay, PhonePe, Paytm, BHIM, and any UPI app.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {initialUpiId ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => void saveUpiId(null)}
            >
              Remove UPI ID
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              <QrCode className="h-4 w-4" />
              Save
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

export function UpiDialog({
  open,
  onClose,
  initialUpiId,
}: {
  open: boolean;
  onClose: () => void;
  initialUpiId: string | null;
}) {
  if (!open) return null;
  return (
    <UpiDialogInner
      key={initialUpiId ?? ""}
      onClose={onClose}
      initialUpiId={initialUpiId}
    />
  );
}
