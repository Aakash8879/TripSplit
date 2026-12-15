"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Plus,
  Calendar,
  Archive,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cn,
  formatDateRange,
  formatMinorCurrency,
  majorToMinor,
} from "@/lib/utils";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

export function TripsView({
  trips,
}: {
  trips: UserDashboardSummary["trips"];
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"active" | "archived">("active");
  const [modalOpen, setModalOpen] = React.useState(false);

  // Create Trip form state
  const [name, setName] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [startDate, setStartDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = React.useState(() =>
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [budgetStr, setBudgetStr] = React.useState("");
  const [currency, setCurrency] = React.useState("INR");
  const [friendsInput, setFriendsInput] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [archivingTripId, setArchivingTripId] = React.useState<string | null>(
    null
  );

  const filteredTrips = trips.filter((t) =>
    tab === "active" ? !t.isArchived : t.isArchived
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
          data.error || "Could not update the trip. Please try again."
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            My Trips
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Organize group getaways, manage friends, and track trip budgets.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          New Trip
        </Button>
      </div>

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
      </Tabs>

      {filteredTrips.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={
            tab === "active" ? "No active trips yet" : "No archived trips"
          }
          description={
            tab === "active"
              ? "Create your first trip, invite friends, and start splitting expenses effortlessly."
              : "Completed trips you archive will appear here for future reference."
          }
          action={
            tab === "active" ? (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Create a Trip
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTrips.map((trip, idx) => {
            const budgetPct =
              trip.budgetMinor && trip.budgetMinor > 0
                ? Math.min(
                    100,
                    Math.round(
                      (trip.totalExpenditureMinor / trip.budgetMinor) * 100
                    )
                  )
                : null;

            return (
              <div
                key={trip.id}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min(idx, 6) * 30}ms` }}
              >
                <Card className="hover:border-slate-300 transition-colors h-full flex flex-col">
                  <CardContent className="pt-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/trips/${trip.id}`}
                            className="text-base font-semibold text-slate-900 hover:text-indigo-600 transition-colors"
                          >
                            {trip.name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              {trip.destination}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatDateRange(trip.startDate, trip.endDate)}
                            </span>
                          </div>
                        </div>

                        <Badge
                          variant={
                            trip.myNetBalanceMinor > 0
                              ? "positive"
                              : trip.myNetBalanceMinor < 0
                                ? "negative"
                                : "default"
                          }
                          className="tabular-nums shrink-0"
                        >
                          {trip.myNetBalanceMinor === 0
                            ? "Settled"
                            : formatMinorCurrency(
                                trip.myNetBalanceMinor,
                                trip.currency,
                                { showSign: true }
                              )}
                        </Badge>
                      </div>

                      {budgetPct !== null && trip.budgetMinor && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                            <span>
                              Spent{" "}
                              <strong className="text-slate-700">
                                {formatMinorCurrency(
                                  trip.totalExpenditureMinor,
                                  trip.currency
                                )}
                              </strong>
                            </span>
                            <span>
                              Budget{" "}
                              {formatMinorCurrency(
                                trip.budgetMinor,
                                trip.currency
                              )}{" "}
                              ({budgetPct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                budgetPct >= 95
                                  ? "bg-rose-500"
                                  : "bg-indigo-600"
                              )}
                              style={{ width: `${budgetPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3.5">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {trip.members.slice(0, 4).map((m) => (
                            <Avatar
                              key={m.id}
                              name={m.name}
                              avatarUrl={m.avatarUrl}
                              size="xs"
                              className="ring-2 ring-white"
                            />
                          ))}
                        </div>
                        <span className="text-xs text-slate-500">
                          {trip.memberCount}{" "}
                          {trip.memberCount === 1 ? "member" : "members"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {trip.isOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={archivingTripId === trip.id}
                          onClick={() =>
                            handleToggleArchive(trip.id, !trip.isArchived)
                          }
                          title={
                            trip.isArchived ? "Reopen trip" : "Archive trip"
                          }
                        >
                          {archivingTripId === trip.id ? null : trip.isArchived ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        )}
                        <Link href={`/trips/${trip.id}`}>
                          <Button variant="outline" size="sm">
                            Open
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Trip Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Trip"
        description="Set up a shared ledger for your next trip with friends."
      >
        <form onSubmit={handleCreateTrip} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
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
                {["INR", "USD", "EUR", "GBP", "THB", "AED", "SGD"].map((c) => (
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
            <Label htmlFor="trip-friends">
              Friends&apos; usernames (optional, comma-separated)
            </Label>
            <Input
              id="trip-friends"
              placeholder="rahul, priya_k"
              value={friendsInput}
              onChange={(e) => setFriendsInput(e.target.value)}
            />
            <p className="text-[11px] text-slate-400">
              You can also share a secure invite link from inside the trip.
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
              {submitting ? "Creating..." : "Create Trip"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
