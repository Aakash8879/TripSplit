"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { majorToMinor } from "@/lib/utils";
import type { TripWithLedger } from "@/lib/services/trip-ledger";

function TripSettingsDialogInner({
  trip,
  onClose,
}: {
  trip: TripWithLedger["trip"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = React.useState(trip.name);
  const [destination, setDestination] = React.useState(trip.destination);
  const [description, setDescription] = React.useState(trip.description ?? "");
  const [startDate, setStartDate] = React.useState(() =>
    new Date(trip.startDate).toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = React.useState(() =>
    new Date(trip.endDate).toISOString().slice(0, 10),
  );
  const [budgetStr, setBudgetStr] = React.useState(() =>
    trip.budgetMinor ? (trip.budgetMinor / 100).toString() : "",
  );
  const [busy, setBusy] = React.useState(false);
  const [archiving, setArchiving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let budgetMinor: number | null = null;
    if (budgetStr.trim()) {
      try {
        budgetMinor = majorToMinor(budgetStr);
        if (budgetMinor <= 0) {
          setError("Budget must be greater than zero");
          return;
        }
      } catch {
        setError("Enter a valid budget amount");
        return;
      }
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          destination,
          description: description.trim() || null,
          startDate,
          endDate,
          budgetMinor,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to update trip");
        return;
      }
      toast.success("Trip updated");
      onClose();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while saving trip");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleArchive() {
    setError(null);
    setArchiving(true);
    try {
      const nextArchived = !trip.isArchived;
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: nextArchived }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not update trip status");
        return;
      }
      toast.success(nextArchived ? "Trip archived" : "Trip reopened");
      onClose();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while updating trip");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Trip settings"
      description={`Update details, dates, or budget (${trip.currency}) for ${trip.name}.`}
      className="sm:max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative"
          >
            {error}
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="edit-trip-name">Trip name</Label>
          <Input
            id="edit-trip-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-trip-dest">Destination</Label>
          <Input
            id="edit-trip-dest"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="edit-trip-start">Start date</Label>
            <Input
              id="edit-trip-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-trip-end">End date</Label>
            <Input
              id="edit-trip-end"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-trip-budget">
            Budget in {trip.currency} (optional)
          </Label>
          <Input
            id="edit-trip-budget"
            type="number"
            step="0.01"
            min="1"
            placeholder="No budget limit"
            className="tabular-nums"
            value={budgetStr}
            onChange={(e) => setBudgetStr(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-trip-desc">Notes (optional)</Label>
          <Textarea
            id="edit-trip-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={archiving}
            disabled={busy}
            onClick={() => void handleToggleArchive()}
          >
            {trip.isArchived ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                Reopen trip
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" />
                Archive trip
              </>
            )}
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || archiving}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={archiving}>
              <Save className="h-4 w-4" />
              Save changes
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

export function TripSettingsDialog({
  open,
  trip,
  onClose,
}: {
  open: boolean;
  trip: TripWithLedger["trip"];
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <TripSettingsDialogInner
      key={`${trip.id}-${trip.name}-${trip.isArchived}`}
      trip={trip}
      onClose={onClose}
    />
  );
}
