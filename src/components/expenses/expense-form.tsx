"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Users, Wallet, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { cn, formatMinorCurrency, majorToMinor } from "@/lib/utils";
import type { SplitMethodType } from "@/lib/finance/engine";

export interface ExpenseFormMember {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export interface ExpenseFormTripOption {
  id: string;
  name: string;
  currency: string;
  members: ExpenseFormMember[];
}

export interface InitialExpenseData {
  id: string;
  tripId: string;
  title: string;
  description: string | null;
  amountMinor: number;
  currency: string;
  category: string;
  splitMethod: SplitMethodType;
  expenseDate: string;
  receiptUrl: string | null;
  payers: { userId: string; amountPaidMinor: number }[];
  splits: {
    userId: string;
    amountOwedMinor: number;
    percentageBps: number | null;
  }[];
}

interface ExpenseFormProps {
  trips: ExpenseFormTripOption[];
  currentUserId: string;
  defaultTripId?: string;
  initialExpense?: InitialExpenseData;
  onSuccess?: (tripId: string) => void;
  onCancel?: () => void;
}

export function ExpenseForm({
  trips,
  currentUserId,
  defaultTripId,
  initialExpense,
  onSuccess,
  onCancel,
}: ExpenseFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialExpense);

  const [tripId, setTripId] = React.useState(
    initialExpense?.tripId ?? defaultTripId ?? trips[0]?.id ?? ""
  );
  const selectedTrip = React.useMemo(
    () => trips.find((t) => t.id === tripId) ?? trips[0],
    [trips, tripId]
  );

  const members = React.useMemo(
    () => selectedTrip?.members ?? [],
    [selectedTrip]
  );

  const [title, setTitle] = React.useState(initialExpense?.title ?? "");
  const [amountStr, setAmountStr] = React.useState(
    initialExpense ? (initialExpense.amountMinor / 100).toString() : ""
  );
  const [currency, setCurrency] = React.useState(
    initialExpense?.currency ?? selectedTrip?.currency ?? "INR"
  );
  const [category, setCategory] = React.useState(
    initialExpense?.category ?? "FOOD"
  );
  const [expenseDate, setExpenseDate] = React.useState(
    initialExpense?.expenseDate
      ? initialExpense.expenseDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = React.useState(
    initialExpense?.description ?? ""
  );
  const [receiptUrl, setReceiptUrl] = React.useState(
    initialExpense?.receiptUrl ?? ""
  );
  const [splitMethod, setSplitMethod] = React.useState<SplitMethodType>(
    initialExpense?.splitMethod ?? "EQUAL"
  );

  // Payers state: map of userId -> major amount string
  const [multiPayerMode, setMultiPayerMode] = React.useState(
    initialExpense ? initialExpense.payers.length > 1 : false
  );
  const [singlePayerId, setSinglePayerId] = React.useState(
    initialExpense?.payers[0]?.userId ?? currentUserId
  );
  const [payerAmounts, setPayerAmounts] = React.useState<Record<string, string>>(
    () => {
      if (!initialExpense) return {};
      const map: Record<string, string> = {};
      for (const p of initialExpense.payers) {
        map[p.userId] = (p.amountPaidMinor / 100).toString();
      }
      return map;
    }
  );

  // Participants state
  const [selectedParticipants, setSelectedParticipants] = React.useState<
    Set<string>
  >(() => {
    if (initialExpense) {
      return new Set(initialExpense.splits.map((s) => s.userId));
    }
    return new Set(members.map((m) => m.userId));
  });

  // Exact/Unequal amounts (major string) and Percentage values (0-100 string)
  const [customSplitAmounts, setCustomSplitAmounts] = React.useState<
    Record<string, string>
  >(() => {
    if (!initialExpense) return {};
    const map: Record<string, string> = {};
    for (const s of initialExpense.splits) {
      map[s.userId] = (s.amountOwedMinor / 100).toString();
    }
    return map;
  });

  const [percentageValues, setPercentageValues] = React.useState<
    Record<string, string>
  >(() => {
    if (!initialExpense) return {};
    const map: Record<string, string> = {};
    for (const s of initialExpense.splits) {
      if (s.percentageBps !== null) {
        map[s.userId] = (s.percentageBps / 100).toString();
      }
    }
    return map;
  });

  // Update members & currency when switching trips (only when creating)
  function handleTripChange(nextTripId: string) {
    setTripId(nextTripId);
    const nextTrip = trips.find((t) => t.id === nextTripId);
    if (!nextTrip || isEditing) return;
    setCurrency(nextTrip.currency);
    setSelectedParticipants(new Set(nextTrip.members.map((m) => m.userId)));
    const hasCurrentUser = nextTrip.members.some(
      (m) => m.userId === currentUserId
    );
    setSinglePayerId(
      hasCurrentUser ? currentUserId : nextTrip.members[0]?.userId ?? ""
    );
    setPayerAmounts({});
  }

  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const totalMinor = React.useMemo(() => {
    try {
      const n = Number(amountStr);
      if (!amountStr || !Number.isFinite(n) || n <= 0) return 0;
      return majorToMinor(amountStr);
    } catch {
      return 0;
    }
  }, [amountStr]);

  const participantList = members.filter((m) =>
    selectedParticipants.has(m.userId)
  );

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!tripId) {
      setError("Please select a trip");
      return;
    }
    if (totalMinor <= 0) {
      setError("Enter a valid positive amount");
      return;
    }
    if (participantList.length === 0) {
      setError("Select at least one participant");
      return;
    }

    // Build payers
    let payersPayload: { userId: string; amountPaidMinor: number }[] = [];
    if (!multiPayerMode) {
      if (!singlePayerId) {
        setError("Select who paid for this expense");
        return;
      }
      payersPayload = [{ userId: singlePayerId, amountPaidMinor: totalMinor }];
    } else {
      for (const m of members) {
        const val = payerAmounts[m.userId];
        if (val && Number(val) > 0) {
          payersPayload.push({
            userId: m.userId,
            amountPaidMinor: majorToMinor(val),
          });
        }
      }
      const paidSum = payersPayload.reduce(
        (acc, p) => acc + p.amountPaidMinor,
        0
      );
      if (payersPayload.length === 0) {
        setError("Enter payment amounts for at least one payer");
        return;
      }
      if (paidSum !== totalMinor) {
        setError(
          `Total paid (${formatMinorCurrency(paidSum, currency)}) must equal expense amount (${formatMinorCurrency(totalMinor, currency)})`
        );
        return;
      }
    }

    // Build participants & splits
    const participantsPayload = participantList.map((m) => {
      if (splitMethod === "EQUAL") {
        return { userId: m.userId };
      }
      if (splitMethod === "PERCENTAGE") {
        const pct = Number(percentageValues[m.userId] || 0);
        return {
          userId: m.userId,
          percentageBps: Math.round(pct * 100),
        };
      }
      const amtStr = customSplitAmounts[m.userId] || "0";
      return {
        userId: m.userId,
        amountOwedMinor: majorToMinor(amtStr),
      };
    });

    if (splitMethod === "PERCENTAGE") {
      const totalBps = participantsPayload.reduce(
        (acc, p) => acc + (p.percentageBps ?? 0),
        0
      );
      if (totalBps !== 10000) {
        setError(
          `Percentages must add up to 100% (currently ${(totalBps / 100).toFixed(2)}%)`
        );
        return;
      }
    }

    if (splitMethod === "EXACT" || splitMethod === "UNEQUAL") {
      const splitSum = participantsPayload.reduce(
        (acc, p) => acc + (p.amountOwedMinor ?? 0),
        0
      );
      if (splitSum !== totalMinor) {
        setError(
          `Split amounts (${formatMinorCurrency(splitSum, currency)}) must equal ${formatMinorCurrency(totalMinor, currency)}`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = isEditing
        ? `/api/trips/${tripId}/expenses/${initialExpense!.id}`
        : `/api/trips/${tripId}/expenses`;
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          amountMinor: totalMinor,
          currency,
          category,
          splitMethod,
          expenseDate,
          receiptUrl: receiptUrl || null,
          ...(isEditing ? {} : { idempotencyKey }),
          payers: payersPayload,
          participants: participantsPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save expense");
        return;
      }

      toast.success(isEditing ? "Expense updated" : "Expense added");
      if (onSuccess) {
        onSuccess(tripId);
      } else {
        React.startTransition(() => {
          router.push(`/trips/${tripId}`);
          router.refresh();
        });
      }
    } catch {
      setError("Network error while saving expense");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Core Expense Details */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isEditing && trips.length > 1 && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="trip">Trip</Label>
                <Select
                  id="trip"
                  value={tripId}
                  onChange={(e) => handleTripChange(e.target.value)}
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.currency})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="title">Expense title</Label>
              <Input
                id="title"
                required
                placeholder="e.g. Beachfront Villa, Dinner at Thalassa"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="amount">Amount</Label>
              <div className="flex gap-2">
                <Select
                  aria-label="Currency (fixed to the trip's currency)"
                  title="Each trip uses a single currency"
                  disabled
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-24 shrink-0"
                >
                  {["INR", "USD", "EUR", "GBP", "THB", "AED", "SGD"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  className="tabular-nums font-medium"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <Label>Category</Label>
            <div
              className={cn(
                "grid gap-2",
                isEditing ? "grid-cols-4" : "grid-cols-4 sm:grid-cols-8"
              )}
            >
              {EXPENSE_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-[11px] font-medium transition-all cursor-pointer",
                      active
                        ? "border-indigo-600 bg-indigo-50/70 text-indigo-700 ring-1 ring-indigo-600"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="truncate w-full text-center">
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="description">Notes (optional)</Label>
              <Textarea
                id="description"
                rows={2}
                placeholder="Any extra context..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="receiptUrl">Receipt image URL (optional)</Label>
              <Input
                id="receiptUrl"
                type="url"
                placeholder="https://..."
                value={receiptUrl}
                onChange={(e) => setReceiptUrl(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Paid By Section */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">Paid by</h3>
            </div>
            <button
              type="button"
              onClick={() => setMultiPayerMode((v) => !v)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              {multiPayerMode ? "Switch to single payer" : "Multiple people paid?"}
            </button>
          </div>

          {!multiPayerMode ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {members.map((m) => {
                const selected = singlePayerId === m.userId;
                return (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => setSinglePayerId(m.userId)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                      selected
                        ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    )}
                  >
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-xs font-medium text-slate-900">
                      {m.name}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {members.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-xs font-medium text-slate-900">
                      {m.name}
                    </span>
                  </div>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="w-32 h-8 text-xs tabular-nums text-right"
                    value={payerAmounts[m.userId] ?? ""}
                    onChange={(e) =>
                      setPayerAmounts((prev) => ({
                        ...prev,
                        [m.userId]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Participants & Split Method */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Split between ({participantList.length} selected)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedParticipants(new Set(members.map((m) => m.userId)))
                }
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Select all
              </button>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => setSelectedParticipants(new Set())}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Split Method Tabs */}
          <Tabs
            value={splitMethod}
            onValueChange={(val) => setSplitMethod(val as SplitMethodType)}
          >
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="EQUAL">Equal</TabsTrigger>
              <TabsTrigger value="EXACT">Exact</TabsTrigger>
              <TabsTrigger value="PERCENTAGE">Percent %</TabsTrigger>
              <TabsTrigger value="UNEQUAL">Custom</TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Live Allocation Helper */}
          {totalMinor > 0 && splitMethod !== "EQUAL" && (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-500">
                {splitMethod === "PERCENTAGE"
                  ? "Percentage allocation"
                  : "Split allocation"}
              </span>
              {splitMethod === "PERCENTAGE" ? (
                (() => {
                  const totalPct = participantList.reduce(
                    (acc, m) => acc + (Number(percentageValues[m.userId]) || 0),
                    0
                  );
                  const diff = Math.round((100 - totalPct) * 100) / 100;
                  return (
                    <Badge
                      variant={
                        Math.abs(diff) < 0.01 ? "positive" : "warning"
                      }
                      className="tabular-nums"
                    >
                      {Math.abs(diff) < 0.01
                        ? "100% allocated"
                        : `${diff > 0 ? `${diff}% left` : `${Math.abs(diff)}% over`}`}
                    </Badge>
                  );
                })()
              ) : (
                (() => {
                  const allocatedMinor = participantList.reduce((acc, m) => {
                    try {
                      const val = customSplitAmounts[m.userId];
                      return acc + (val ? majorToMinor(val) : 0);
                    } catch {
                      return acc;
                    }
                  }, 0);
                  const diffMinor = totalMinor - allocatedMinor;
                  return (
                    <Badge
                      variant={diffMinor === 0 ? "positive" : "warning"}
                      className="tabular-nums"
                    >
                      {diffMinor === 0
                        ? "Balanced"
                        : diffMinor > 0
                          ? `${formatMinorCurrency(diffMinor, currency)} left`
                          : `${formatMinorCurrency(Math.abs(diffMinor), currency)} over`}
                    </Badge>
                  );
                })()
              )}
            </div>
          )}

          {/* Participant Rows */}
          <div className="space-y-2">
            {members.map((m) => {
              const included = selectedParticipants.has(m.userId);
              const equalShareMinor =
                included && participantList.length > 0 && totalMinor > 0
                  ? Math.floor(totalMinor / participantList.length)
                  : 0;

              return (
                <div
                  key={m.userId}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                    included
                      ? "border-indigo-200/80 bg-indigo-50/30"
                      : "border-slate-100 bg-white opacity-60"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleParticipant(m.userId)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-md border transition-colors shrink-0",
                        included
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white"
                      )}
                    >
                      {included && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-xs font-medium text-slate-900">
                      {m.name}
                    </span>
                  </button>

                  {included && splitMethod === "EQUAL" && (
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {formatMinorCurrency(equalShareMinor, currency)}
                    </span>
                  )}

                  {included &&
                    (splitMethod === "EXACT" || splitMethod === "UNEQUAL") && (
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        className="w-28 h-8 text-xs tabular-nums text-right"
                        value={customSplitAmounts[m.userId] ?? ""}
                        onChange={(e) =>
                          setCustomSplitAmounts((prev) => ({
                            ...prev,
                            [m.userId]: e.target.value,
                          }))
                        }
                      />
                    )}

                  {included && splitMethod === "PERCENTAGE" && (
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        placeholder="0"
                        className="w-20 h-8 text-xs tabular-nums text-right"
                        value={percentageValues[m.userId] ?? ""}
                        onChange={(e) =>
                          setPercentageValues((prev) => ({
                            ...prev,
                            [m.userId]: e.target.value,
                          }))
                        }
                      />
                      <span className="text-xs text-slate-500">%</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save changes"
              : "Save expense"}
        </Button>
      </div>
    </form>
  );
}
