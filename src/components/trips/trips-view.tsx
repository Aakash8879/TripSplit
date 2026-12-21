"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, FileDown, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TripMilestone } from "@/components/trips/trip-milestone";
import { SavedFriendsPicker } from "@/components/trips/saved-friends-picker";
import { usePdfDownload } from "@/components/trips/use-pdf-download";
import { SUPPORTED_CURRENCIES } from "@/lib/fx";
import { majorToMinor } from "@/lib/utils";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

export function TripsView({
  trips,
  startCreating = false,
}: {
  /** Opens the new trip form straight away */
  startCreating?: boolean;
  trips: UserDashboardSummary["trips"];
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"active" | "archived">("active");
  const [modalOpen, setModalOpen] = React.useState(startCreating);

  // Create Trip form state
  const [name, setName] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [startDate, setStartDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = React.useState(() =>
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
  );
  const [budgetStr, setBudgetStr] = React.useState("");
  const [currency, setCurrency] = React.useState("INR");
  const [friendsInput, setFriendsInput] = React.useState("");
  // Chips and the username box stay in sync through this one string
  const pickedUsernames = React.useMemo(
    () =>
      new Set(
        friendsInput
          .split(/[,\s]+/)
          .map((u) => u.trim().replace(/^@/, "").toLowerCase())
          .filter(Boolean),
      ),
    [friendsInput],
  );
  const [guestsInput, setGuestsInput] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [archivingTripId, setArchivingTripId] = React.useState<string | null>(
    null,
  );

  const { pending: exportingTripId, download } = usePdfDownload();

  const filteredTrips = trips.filter((t) =>
    tab === "active" ? !t.isArchived : t.isArchived,
  );

  async function handleCreateTrip(e: React.FormEvent) {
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

    const memberUsernames = friendsInput
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const guestNames = guestsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          destination,
          description: description || undefined,
          startDate,
          endDate,
          budgetMinor,
          currency,
          memberUsernames,
          guestNames,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create trip");
        return;
      }
      setModalOpen(false);
      setName("");
      setDestination("");
      setDescription("");
      setBudgetStr("");
      setFriendsInput("");
      setGuestsInput("");
      toast.success("Trip created");
      React.startTransition(() => {
        router.push(`/trips/${data.trip.id}`);
        router.refresh();
      });
    } catch {
      setError("Network error while creating trip");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleArchive(tripId: string, archive: boolean) {
    setArchivingTripId(tripId);
    try {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: archive }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          data.error || "Could not update the trip. Please try again.",
        );
        return;
      }
      toast.success(archive ? "Trip archived" : "Trip reopened");
      React.startTransition(() => {
        router.refresh();
      });
    } finally {
      setArchivingTripId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trips"
        description="Every trip keeps its own hisab."
        action={
          <Button size="lg" onClick={() => setModalOpen(true)}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            New trip
          </Button>
        }
      />

      {/* Active / Archived Tabs */}
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "active" | "archived")}
      >
        <TabsList>
          <TabsTrigger value="active">
            Active ({trips.filter((t) => !t.isArchived).length})
          </TabsTrigger>
          <TabsTrigger value="archived">
            Archived ({trips.filter((t) => t.isArchived).length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-6">
          {filteredTrips.length === 0 ? (
            <EmptyState
              title={
                tab === "active" ? "No trips on the road" : "No archived trips"
              }
              description={
                tab === "active"
                  ? "Start a trip, add your friends, and put the first expense in."
                  : "When a trip is over and settled, archive it to keep this list short."
              }
              action={
                tab === "active" ? (
                  <Button onClick={() => setModalOpen(true)}>
                    Create a trip
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredTrips.map((trip) => (
                <TripMilestone
                  key={trip.id}
                  trip={trip}
                  action={
                    <div className="-mr-2 flex">
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={exportingTripId === trip.id}
                        disabled={exportingTripId !== null}
                        onClick={() => download(trip.id, trip.id)}
                        aria-label={`Download PDF of ${trip.name}`}
                      >
                        {exportingTripId !== trip.id && (
                          <FileDown className="h-4 w-4" />
                        )}
                        PDF
                      </Button>
                      {trip.isOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={archivingTripId === trip.id}
                          onClick={() =>
                            handleToggleArchive(trip.id, !trip.isArchived)
                          }
                          aria-label={`${trip.isArchived ? "Reopen" : "Archive"} ${trip.name}`}
                        >
                          {archivingTripId ===
                          trip.id ? null : trip.isArchived ? (
                            <RotateCcw className="h-4 w-4" />
                          ) : (
                            <Archive className="h-4 w-4" />
                          )}
                          {trip.isArchived ? "Reopen" : "Archive"}
                        </Button>
                      )}
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Trip Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New trip"
        description="Only the people you add can see it."
      >
        <form onSubmit={handleCreateTrip} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="trip-name">Trip name</Label>
            <Input
              id="trip-name"
              required
              placeholder="e.g. Goa Weekend 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trip-dest">Destination</Label>
            <Input
              id="trip-dest"
              required
              placeholder="e.g. North Goa, India"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="trip-start">Start date</Label>
              <Input
                id="trip-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trip-end">End date</Label>
              <Input
                id="trip-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="trip-currency">Currency</Label>
              <Select
                id="trip-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trip-budget">Budget (optional)</Label>
              <Input
                id="trip-budget"
                type="number"
                step="0.01"
                min="1"
                placeholder="e.g. 50000"
                className="tabular-nums"
                value={budgetStr}
                onChange={(e) => setBudgetStr(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trip-guests">
              Guests without accounts (optional)
            </Label>
            <Input
              id="trip-guests"
              placeholder="Rohan, Priya, Amit"
              value={guestsInput}
              onChange={(e) => setGuestsInput(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Separate names with commas. They can claim their expenses later via
              an invite link.
            </p>
          </div>

          <SavedFriendsPicker
            mode="toggle"
            selectedUsernames={pickedUsernames}
            onPick={(f) => {
              const next = new Set(pickedUsernames);
              if (next.has(f.username)) next.delete(f.username);
              else next.add(f.username);
              setFriendsInput([...next].join(", "));
            }}
          />

          <div className="space-y-1.5">
            <Label htmlFor="trip-friends">
              Friends&apos; usernames (optional)
            </Label>
            <Input
              id="trip-friends"
              placeholder="rahul, priya_k"
              value={friendsInput}
              onChange={(e) => setFriendsInput(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Separate them with commas. You can also send an invite link later.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trip-desc">Notes (optional)</Label>
            <Textarea
              id="trip-desc"
              rows={2}
              placeholder="Villa booking details, flight info..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create trip
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
