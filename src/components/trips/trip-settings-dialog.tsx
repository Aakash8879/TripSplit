"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, Lock, RotateCcw, Save, Trash2, Unlock, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { majorToMinor } from "@/lib/utils";
import type { MemberBalance } from "@/lib/finance/engine";
import type { TripWithLedger } from "@/lib/services/trip-ledger";

function TripSettingsDialogInner({
  trip,
  members,
  currentUserId,
  onClose,
}: {
  trip: TripWithLedger["trip"];
  members: MemberBalance[];
  currentUserId: string;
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
  const [statusBusy, setStatusBusy] = React.useState<"archive" | "lock" | null>(
    null,
  );
  const [nextOwnerId, setNextOwnerId] = React.useState("");
  const [transferBusy, setTransferBusy] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleteBusy, setDeleteBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const eligibleNextOwners = members.filter(
    (m) => m.status === "ACTIVE" && !m.isGuest && m.userId !== currentUserId,
  );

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

  async function handleToggleFlag(field: "isArchived" | "isLocked") {
    setError(null);
    setStatusBusy(field === "isArchived" ? "archive" : "lock");
    const nextValue = field === "isArchived" ? !trip.isArchived : !trip.isLocked;
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextValue }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not update trip status");
        return;
      }
      if (field === "isArchived") {
        toast.success(nextValue ? "Trip archived" : "Trip reopened");
      } else {
        toast.success(
          nextValue
            ? "Expenses locked for final settlement"
            : "Expenses unlocked",
        );
      }
      onClose();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while updating trip");
    } finally {
      setStatusBusy(null);
    }
  }

  async function handleTransferOwnership() {
    if (!nextOwnerId) return;
    setError(null);
    setTransferBusy(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newOwnerId: nextOwnerId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not transfer ownership");
        return;
      }
      toast.success("Organiser role transferred");
      onClose();
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error while transferring ownership");
    } finally {
      setTransferBusy(false);
    }
  }

  async function handleDeleteTrip() {
    setError(null);
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not delete trip");
        return;
      }
      toast.success("Trip deleted");
      onClose();
      React.startTransition(() => {
        router.push("/trips");
        router.refresh();
      });
    } catch {
      setError("Network error while deleting trip");
    } finally {
      setDeleteBusy(false);
    }
  }

  const anyBusy = busy || statusBusy !== null || transferBusy || deleteBusy;

  return (
    <Dialog
      open
      onClose={() => {
        if (!anyBusy) onClose();
      }}
      title="Trip settings"
      description={`Update details, dates, lock status, or budget (${trip.currency}) for ${trip.name}.`}
      className="sm:max-w-lg"
    >
      <div className="space-y-5">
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

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={anyBusy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={anyBusy && !busy}>
              <Save className="h-4 w-4" />
              Save changes
            </Button>
          </div>
        </form>

        {/* Lock / Archive / Ownership / Delete */}
        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={statusBusy === "lock"}
              disabled={anyBusy && statusBusy !== "lock"}
              onClick={() => void handleToggleFlag("isLocked")}
            >
              {trip.isLocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" />
                  Unlock expenses
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Lock expenses for settlement
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={statusBusy === "archive"}
              disabled={anyBusy && statusBusy !== "archive"}
              onClick={() => void handleToggleFlag("isArchived")}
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
          </div>

          {eligibleNextOwners.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border bg-muted/35 p-3">
              <Label htmlFor="transfer-owner-select" className="text-xs">
                Transfer organiser role
              </Label>
              <div className="flex gap-2">
                <Select
                  id="transfer-owner-select"
                  value={nextOwnerId}
                  onChange={(e) => setNextOwnerId(e.target.value)}
                  className="h-9 text-sm"
                >
                  <option value="">Choose a member…</option>
                  {eligibleNextOwners.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name} (@{m.username})
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!nextOwnerId || anyBusy}
                  loading={transferBusy}
                  onClick={() => void handleTransferOwnership()}
                >
                  <UserCog className="h-3.5 w-3.5" />
                  Transfer
                </Button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-negative/25 bg-negative/5 p-3">
            {!confirmDelete ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Permanently delete this trip and all its expenses
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={anyBusy}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete trip
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-negative">
                  Are you sure? This cannot be undone.
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={deleteBusy}
                    onClick={() => setConfirmDelete(false)}
                  >
                    Keep trip
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    loading={deleteBusy}
                    onClick={() => void handleDeleteTrip()}
                  >
                    Yes, delete permanently
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}

export function TripSettingsDialog({
  open,
  trip,
  members,
  currentUserId,
  onClose,
}: {
  open: boolean;
  trip: TripWithLedger["trip"];
  members: MemberBalance[];
  currentUserId: string;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <TripSettingsDialogInner
      key={`${trip.id}-${trip.name}-${trip.isArchived}-${trip.isLocked}`}
      trip={trip}
      members={members}
      currentUserId={currentUserId}
      onClose={onClose}
    />
  );
}
