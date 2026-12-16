"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

/**
 * Next.js keeps visited pages alive while hidden, so without a new key the next
 * expense would open with the last one's values and its idempotency key, and the
 * server would discard it as a duplicate.
 */
export function ExpenseForm(props: ExpenseFormProps) {
  const { bfcacheId } = useRouter();
  const [savedCount, setSavedCount] = React.useState(0);
  return (
    <ExpenseFormFields
      key={`${bfcacheId}-${savedCount}`}
      {...props}
      onSaved={() => setSavedCount((count) => count + 1)}
    />
  );
}

function ExpenseFormFields({
  trips,
  currentUserId,
  defaultTripId,
  initialExpense,
  onSuccess,
  onCancel,
  onSaved,
}: ExpenseFormProps & { onSaved: () => void }) {
  const router = useRouter();
  const formId = React.useId();
  const isEditing = Boolean(initialExpense);

  const [tripId, setTripId] = React.useState(
    initialExpense?.tripId ?? defaultTripId ?? trips[0]?.id ?? "",
  );
  const selectedTrip = React.useMemo(
    () => trips.find((t) => t.id === tripId) ?? trips[0],
    [trips, tripId],
  );

  const members = React.useMemo(
    () => selectedTrip?.members ?? [],
    [selectedTrip],
  );

  const [title, setTitle] = React.useState(initialExpense?.title ?? "");
  const [amountStr, setAmountStr] = React.useState(
    initialExpense ? (initialExpense.amountMinor / 100).toString() : "",
  );
  const [currency, setCurrency] = React.useState(
    initialExpense?.currency ?? selectedTrip?.currency ?? "INR",
  );
  const [category, setCategory] = React.useState(
    initialExpense?.category ?? "FOOD",
  );
  const [expenseDate, setExpenseDate] = React.useState(
    initialExpense?.expenseDate
      ? initialExpense.expenseDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  );
  const [description, setDescription] = React.useState(
    initialExpense?.description ?? "",
  );
  const [receiptUrl, setReceiptUrl] = React.useState(
    initialExpense?.receiptUrl ?? "",
  );
  const [splitMethod, setSplitMethod] = React.useState<SplitMethodType>(
    initialExpense?.splitMethod ?? "EQUAL",
  );

  // Payers state: map of userId -> major amount string
  const [multiPayerMode, setMultiPayerMode] = React.useState(
    initialExpense ? initialExpense.payers.length > 1 : false,
  );
  const [singlePayerId, setSinglePayerId] = React.useState(
    initialExpense?.payers[0]?.userId ?? currentUserId,
  );
  const [payerAmounts, setPayerAmounts] = React.useState<
    Record<string, string>
  >(() => {
    if (!initialExpense) return {};
    const map: Record<string, string> = {};
    for (const p of initialExpense.payers) {
      map[p.userId] = (p.amountPaidMinor / 100).toString();
    }
    return map;
  });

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
      (m) => m.userId === currentUserId,
    );
    setSinglePayerId(
      hasCurrentUser ? currentUserId : (nextTrip.members[0]?.userId ?? ""),
    );
    setPayerAmounts({});
  }

  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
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
    selectedParticipants.has(m.userId),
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
        0,
      );
      if (payersPayload.length === 0) {
        setError("Enter payment amounts for at least one payer");
        return;
      }
      if (paidSum !== totalMinor) {
        setError(
          `Total paid (${formatMinorCurrency(paidSum, currency)}) must equal expense amount (${formatMinorCurrency(totalMinor, currency)})`,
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
        0,
      );
      if (totalBps !== 10000) {
        setError(
          `Percentages must add up to 100% (currently ${(totalBps / 100).toFixed(2)}%)`,
        );
        return;
      }
    }

    if (splitMethod === "EXACT" || splitMethod === "UNEQUAL") {
      const splitSum = participantsPayload.reduce(
        (acc, p) => acc + (p.amountOwedMinor ?? 0),
        0,
      );
      if (splitSum !== totalMinor) {
        setError(
          `Split amounts (${formatMinorCurrency(splitSum, currency)}) must equal ${formatMinorCurrency(totalMinor, currency)}`,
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
      onSaved();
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

  const payerName = multiPayerMode
    ? "Several people"
    : singlePayerId === currentUserId
      ? "You"
      : (members.find((m) => m.userId === singlePayerId)?.name ?? "Someone");
  const splitSentence =
    totalMinor === 0
      ? "Enter the amount to see each share."
      : participantList.length === 0
        ? "Pick who shares this expense."
        : `${payerName} paid ${formatMinorCurrency(totalMinor, currency)}. ${
            splitMethod === "EQUAL"
              ? `${participantList.length === 1 ? "One share" : `${participantList.length} shares`} of ${formatMinorCurrency(Math.floor(totalMinor / participantList.length), currency)}.`
              : `Split between ${participantList.length}.`
          }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Core Expense Details */}
      <Card>
        <CardContent className="space-y-5 pt-5">
          {!isEditing && trips.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-trip`}>Trip</Label>
              <Select
                id={`${formId}-trip`}
                name="trip"
                value={tripId}
                onChange={(e) => handleTripChange(e.target.value)}
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-amount`}>Amount in {currency}</Label>
            <Input
              id={`${formId}-amount`}
              name="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              placeholder="0"
              className="h-20 rounded-xl text-5xl font-black tracking-tight tabular-nums [appearance:textfield] sm:text-5xl [&::-webkit-inner-spin-button]:appearance-none"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-title`}>What was it for?</Label>
              <Input
                id={`${formId}-title`}
                name="title"
                required
                placeholder="Dinner at Thalassa"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-date`}>Date</Label>
              <Input
                id={`${formId}-date`}
                name="date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          {/* Categories */}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold leading-none">
              Category
            </legend>
            <div
              className={cn(
                "grid grid-cols-4 gap-2",
                !isEditing && "md:grid-cols-8",
              )}
            >
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(cat.value)}
                    className={cn(
                      "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 px-1 pb-2 pt-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active
                        ? "border-foreground bg-primary/25"
                        : "border-transparent hover:bg-muted",
                    )}
                  >
                    <CategoryIcon category={cat.value} />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-description`}>Notes (optional)</Label>
              <Textarea
                id={`${formId}-description`}
                name="description"
                rows={2}
                placeholder="Anything your friends should know"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-receiptUrl`}>
                Link to receipt (optional)
              </Label>
              <Input
                id={`${formId}-receiptUrl`}
                name="receiptUrl"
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
              <h3 className="text-lg font-bold">Who paid?</h3>
            </div>
            <button
              type="button"
              onClick={() => setMultiPayerMode((v) => !v)}
              className="cursor-pointer py-2 text-sm font-bold text-sign underline-offset-4 hover:underline"
            >
              {multiPayerMode ? "One person paid" : "More than one person paid"}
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
                    aria-pressed={selected}
                    onClick={() => setSinglePayerId(m.userId)}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      selected
                        ? "border-foreground bg-primary/25"
                        : "border-border bg-card hover:bg-muted",
                    )}
                  >
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-sm font-semibold">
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
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-sm font-semibold">
                      {m.name}
                    </span>
                  </div>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="w-32 h-10 text-right font-semibold tabular-nums"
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
              <h3 className="text-lg font-bold">
                Split between {participantList.length}{" "}
                {participantList.length === 1 ? "person" : "people"}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedParticipants(new Set(members.map((m) => m.userId)))
                }
                className="cursor-pointer px-1 py-2 text-sm font-bold text-sign underline-offset-4 hover:underline"
              >
                Everyone
              </button>
              <button
                type="button"
                onClick={() => setSelectedParticipants(new Set())}
                className="cursor-pointer px-1 py-2 text-sm font-bold text-muted-foreground underline-offset-4 hover:underline"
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
              <TabsTrigger value="EQUAL">Equally</TabsTrigger>
              <TabsTrigger value="EXACT">Exact</TabsTrigger>
              <TabsTrigger value="PERCENTAGE">By %</TabsTrigger>
              <TabsTrigger value="UNEQUAL">Custom</TabsTrigger>
            </TabsList>

            <TabsContent value={splitMethod} className="mt-4 space-y-4">
              {/* Live Allocation Helper */}
              {totalMinor > 0 && splitMethod !== "EQUAL" && (
                <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
                  <span className="text-muted-foreground">
                    {splitMethod === "PERCENTAGE"
                      ? "Must add up to 100%"
                      : `Must add up to ${formatMinorCurrency(totalMinor, currency)}`}
                  </span>
                  {splitMethod === "PERCENTAGE"
                    ? (() => {
                        const totalPct = participantList.reduce(
                          (acc, m) =>
                            acc + (Number(percentageValues[m.userId]) || 0),
                          0,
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
                    : (() => {
                        const allocatedMinor = participantList.reduce(
                          (acc, m) => {
                            try {
                              const val = customSplitAmounts[m.userId];
                              return acc + (val ? majorToMinor(val) : 0);
                            } catch {
                              return acc;
                            }
                          },
                          0,
                        );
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
                      })()}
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
                        "flex items-center justify-between gap-3 min-h-14 rounded-xl border px-3.5 py-1.5 transition-colors",
                        included
                          ? "border-border bg-card"
                          : "border-transparent bg-muted",
                      )}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={included}
                        onClick={() => toggleParticipant(m.userId)}
                        className="flex items-center gap-3 min-h-11 min-w-0 flex-1 cursor-pointer rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-[5px] border transition-colors shrink-0",
                            included
                              ? "border-road bg-road text-white"
                              : "border-input bg-card",
                          )}
                        >
                          {included && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <Avatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          size="xs"
                        />
                        <span className="truncate text-sm font-semibold">
                          {m.name}
                        </span>
                      </button>

                      {included && splitMethod === "EQUAL" && (
                        <span className="font-bold tabular-nums">
                          {formatMinorCurrency(equalShareMinor, currency)}
                        </span>
                      )}

                      {included &&
                        (splitMethod === "EXACT" ||
                          splitMethod === "UNEQUAL") && (
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="w-28 h-10 text-right font-semibold tabular-nums"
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
                            className="w-20 h-10 text-right font-semibold tabular-nums"
                            value={percentageValues[m.userId] ?? ""}
                            onChange={(e) =>
                              setPercentageValues((prev) => ({
                                ...prev,
                                [m.userId]: e.target.value,
                              }))
                            }
                          />
                          <span className="text-xs text-muted-foreground">
                            %
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-negative/25 bg-negative/8 px-4 py-3 text-sm font-medium text-negative"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div
        className={cn(
          "sticky short:static z-20 flex items-center justify-between gap-x-5 gap-y-3 rounded-2xl bg-road p-2.5 pl-4 text-road-foreground shadow-lg",
          // Clear of the phone navigation bar, except inside the edit dialog
          isEditing ? "bottom-2 max-sm:flex-wrap" : "bottom-24 lg:bottom-5",
        )}
      >
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug tabular-nums">
          {splitSentence}
        </p>
        <div className={cn("flex gap-2", isEditing && "max-sm:w-full")}>
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            className={cn(isEditing && "max-sm:flex-1")}
          >
            {isEditing ? "Save changes" : "Save expense"}
          </Button>
        </div>
      </div>
    </form>
  );
}
