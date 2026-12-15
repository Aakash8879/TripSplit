"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Calendar,
  Plus,
  UserPlus,
  Link2,
  Check,
  Pencil,
  Trash2,
  ArrowRight,
  CheckCircle2,
  History,
  Receipt,
  Scale,
  Users,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ExpenseForm,
  type InitialExpenseData,
} from "@/components/expenses/expense-form";
import {
  SettleDialog,
  type SettleDialogTarget,
} from "@/components/settlements/settle-dialog";
import { getCategoryMeta } from "@/lib/categories";
import {
  cn,
  formatDateRange,
  formatMinorCurrency,
  formatShortDate,
} from "@/lib/utils";
import type { TripWithLedger } from "@/lib/services/trip-ledger";
import type { SplitMethodType } from "@/lib/finance/engine";

type TabKey = "expenses" | "balances" | "settlements" | "members" | "activity";

export function TripDetailView({
  data,
  currentUserId,
}: {
  data: TripWithLedger;
  currentUserId: string;
}) {
  const router = useRouter();
  const isOwner = data.trip.createdById === currentUserId;
  const [activeTab, setActiveTab] = React.useState<TabKey>("expenses");

  // Edit expense modal
  const [editingExpense, setEditingExpense] =
    React.useState<InitialExpenseData | null>(null);

  // Settle modal
  const [settleTarget, setSettleTarget] =
    React.useState<SettleDialogTarget | null>(null);

  // Confirm delete/reverse dialog
  const [confirmAction, setConfirmAction] = React.useState<{
    type: "deleteExpense" | "reverseSettlement";
    id: string;
    title: string;
    description: string;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = React.useState(false);

  // Add friend / Invite state
  const [friendUsername, setFriendUsername] = React.useState("");
  const [canOfferInvite, setCanOfferInvite] = React.useState(false);
  const [generatingInvite, setGeneratingInvite] = React.useState(false);
  const [memberMsg, setMemberMsg] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [addingMember, setAddingMember] = React.useState(false);
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = React.useState(false);

  const { trip, ledger, expenses, settlements, activityLogs } = data;
  const activeMembers = ledger.balances.filter((b) => b.status === "ACTIVE");
  const inactiveCount = ledger.balances.length - activeMembers.length;
  const memberWord = activeMembers.length === 1 ? "member" : "members";
  const balanceByUserId = new Map(ledger.balances.map((b) => [b.userId, b]));
  const myBalance = balanceByUserId.get(currentUserId)?.netBalanceMinor ?? 0;

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setMemberMsg(null);
    setCanOfferInvite(false);
    setAddingMember(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: friendUsername }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMemberMsg({ type: "error", text: json.error || "Could not add friend" });
        setCanOfferInvite(res.status === 404);
        return;
      }
      setFriendUsername("");
      setMemberMsg({
        type: "success",
        text: `${json.friend.name} added to trip`,
      });
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setMemberMsg({ type: "error", text: "Network error" });
    } finally {
      setAddingMember(false);
    }
  }

  async function handleGenerateInvite() {
    setMemberMsg(null);
    setGeneratingInvite(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setMemberMsg({
          type: "error",
          text: json.error || "Could not create an invite link",
        });
        return;
      }
      setInviteUrl(json.inviteUrl);
      setCopiedInvite(false);
    } catch {
      setMemberMsg({ type: "error", text: "Network error" });
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleCopyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      setMemberMsg({
        type: "error",
        text: "Could not copy automatically. Select the link and copy it manually.",
      });
      return;
    }
    setCopiedInvite(true);
    toast.success("Invite link copied to clipboard");
    setTimeout(() => setCopiedInvite(false), 2000);
  }

  function handleDeleteExpense(expenseId: string) {
    setConfirmAction({
      type: "deleteExpense",
      id: expenseId,
      title: "Delete Expense",
      description:
        "Are you sure you want to delete this expense? All member balances will be recalculated.",
    });
  }

  function handleReverseSettlement(settlementId: string) {
    setConfirmAction({
      type: "reverseSettlement",
      id: settlementId,
      title: "Reverse Settlement",
      description:
        "Are you sure you want to reverse this settlement? Outstanding balances will be restored.",
    });
  }

  async function executeConfirmedAction() {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction.type === "deleteExpense") {
        const res = await fetch(
          `/api/trips/${trip.id}/expenses/${confirmAction.id}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error || "Could not delete the expense");
          return;
        }
        toast.success("Expense deleted");
      } else {
        const res = await fetch(
          `/api/trips/${trip.id}/settlements/${confirmAction.id}`,
          { method: "PATCH" }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error || "Could not reverse the settlement");
          return;
        }
        toast.success("Settlement reversed");
      }
      setConfirmAction(null);
      React.startTransition(() => {
        router.refresh();
      });
    } finally {
      setConfirmBusy(false);
    }
  }

  async function handleToggleMemberStatus(
    userId: string,
    nextStatus: "ACTIVE" | "INACTIVE"
  ) {
    const res = await fetch(`/api/trips/${trip.id}/members`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status: nextStatus }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Could not update the member");
      return;
    }
    toast.success(
      nextStatus === "ACTIVE" ? "Member reactivated" : "Member deactivated"
    );
    React.startTransition(() => {
      router.refresh();
    });
  }

  const budgetPct =
    trip.budgetMinor && trip.budgetMinor > 0
      ? Math.min(
          100,
          Math.round((ledger.totalExpenditureMinor / trip.budgetMinor) * 100)
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {trip.name}
            </h1>
            {trip.isArchived && <Badge>Archived</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {trip.destination}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDateRange(trip.startDate, trip.endDate)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {activeMembers.length} active {memberWord}
            </span>
          </div>
          {trip.description && (
            <p className="mt-2 text-xs text-slate-600 max-w-2xl">
              {trip.description}
            </p>
          )}
        </div>

        <Link href={`/expenses/new?tripId=${trip.id}`}>
          <Button>
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
        </Link>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">
              Total Expenditure
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatMinorCurrency(ledger.totalExpenditureMinor, trip.currency)}
            </p>
            {budgetPct !== null && trip.budgetMinor && (
              <div className="mt-2.5 space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Budget {formatMinorCurrency(trip.budgetMinor, trip.currency)}</span>
                  <span>{budgetPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      budgetPct >= 95 ? "bg-rose-500" : "bg-indigo-600"
                    )}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">My Net Balance</p>
            <p
              className={cn(
                "mt-1.5 text-2xl font-semibold tracking-tight tabular-nums",
                myBalance > 0
                  ? "text-emerald-600"
                  : myBalance < 0
                    ? "text-rose-600"
                    : "text-slate-900"
              )}
            >
              {myBalance === 0
                ? "Settled"
                : formatMinorCurrency(myBalance, trip.currency, {
                    showSign: true,
                  })}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {myBalance > 0
                ? "Friends owe you"
                : myBalance < 0
                  ? "You owe friends"
                  : "All squared up"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">
              Pending Transfers
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {ledger.suggestedTransfers.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {ledger.suggestedTransfers.length === 0
                ? "Everything settled"
                : "Simplified settlements"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as TabKey)}
        className="w-full"
      >
        <TabsList className="flex flex-wrap h-auto w-full sm:w-auto justify-start">
          <TabsTrigger value="expenses">
            <Receipt className="h-3.5 w-3.5" />
            Expenses ({expenses.length})
          </TabsTrigger>
          <TabsTrigger value="balances">
            <Scale className="h-3.5 w-3.5" />
            Balances
          </TabsTrigger>
          <TabsTrigger value="settlements">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Settlements ({ledger.suggestedTransfers.length})
          </TabsTrigger>
          <TabsTrigger value="members">
            <Users className="h-3.5 w-3.5" />
            Members ({activeMembers.length})
          </TabsTrigger>
          <TabsTrigger value="activity">
            <History className="h-3.5 w-3.5" />
            Audit Log
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Expenses Tab */}
      {activeTab === "expenses" && (
        <div className="space-y-3">
          {expenses.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No expenses yet"
              description="Add the first hotel, meal, cab, or activity expense for this trip."
              action={
                <Link href={`/expenses/new?tripId=${trip.id}`}>
                  <Button>
                    <Plus className="h-4 w-4" />
                    Add Expense
                  </Button>
                </Link>
              }
            />
          ) : (
            expenses.map((exp) => {
              const cat = getCategoryMeta(exp.category);
              const CatIcon = cat.icon;
              const paidBySummary = exp.payers
                .map((p) =>
                  exp.payers.length > 1
                    ? `${p.user.name} (${formatMinorCurrency(p.amountPaidMinor, exp.currency)})`
                    : p.user.name
                )
                .join(", ");

              return (
                <Card key={exp.id} className="hover:border-slate-300 transition-colors">
                  <CardContent className="py-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                            cat.color
                          )}
                        >
                          <CatIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {exp.title}
                            </p>
                            <Badge variant="outline">{exp.splitMethod}</Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Paid by{" "}
                            <span className="font-medium text-slate-700">
                              {paidBySummary}
                            </span>{" "}
                            · {formatShortDate(exp.expenseDate)} ·{" "}
                            {exp.participants.length} participants
                          </p>
                          {exp.description && (
                            <p className="mt-1 text-xs text-slate-500">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-sm font-semibold text-slate-900 tabular-nums">
                            {formatMinorCurrency(exp.amountMinor, exp.currency)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {cat.label}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit expense"
                            onClick={() =>
                              setEditingExpense({
                                id: exp.id,
                                tripId: trip.id,
                                title: exp.title,
                                description: exp.description,
                                amountMinor: exp.amountMinor,
                                currency: exp.currency,
                                category: exp.category,
                                splitMethod: exp.splitMethod as SplitMethodType,
                                expenseDate: new Date(exp.expenseDate)
                                  .toISOString()
                                  .slice(0, 10),
                                receiptUrl: exp.receiptUrl,
                                payers: exp.payers.map((p) => ({
                                  userId: p.userId,
                                  amountPaidMinor: p.amountPaidMinor,
                                })),
                                splits: exp.splits.map((s) => ({
                                  userId: s.userId,
                                  amountOwedMinor: s.amountOwedMinor,
                                  percentageBps: s.percentageBps,
                                })),
                              })
                            }
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {isOwner && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Delete expense"
                              onClick={() => handleDeleteExpense(exp.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Balances Tab */}
      {activeTab === "balances" && (
        <Card>
          <CardHeader>
            <CardTitle>Individual Balances</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {ledger.balances.map((b) => (
              <div
                key={b.userId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={b.name} avatarUrl={b.avatarUrl} size="sm" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {b.name}
                      </span>
                      {b.status === "INACTIVE" && (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Paid {formatMinorCurrency(b.totalPaidMinor, trip.currency)}{" "}
                      · Share{" "}
                      {formatMinorCurrency(b.totalShareMinor, trip.currency)}
                    </p>
                  </div>
                </div>

                <Badge
                  variant={
                    b.netBalanceMinor > 0
                      ? "positive"
                      : b.netBalanceMinor < 0
                        ? "negative"
                        : "default"
                  }
                  className="text-xs px-2.5 py-1 tabular-nums"
                >
                  {b.netBalanceMinor === 0
                    ? "Settled"
                    : b.netBalanceMinor > 0
                      ? `Gets back ${formatMinorCurrency(b.netBalanceMinor, trip.currency)}`
                      : `Owes ${formatMinorCurrency(Math.abs(b.netBalanceMinor), trip.currency)}`}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Settlements Tab */}
      {activeTab === "settlements" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recommended Transfers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {ledger.suggestedTransfers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  All balances in this trip are completely settled!
                </div>
              ) : (
                ledger.suggestedTransfers.map((t, i) => {
                  const from = balanceByUserId.get(t.fromUserId);
                  const to = balanceByUserId.get(t.toUserId);
                  if (!from || !to) return null;

                  return (
                    <div
                      key={`${t.fromUserId}-${t.toUserId}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3"
                    >
                      <div className="flex items-center gap-2.5 text-sm">
                        <Avatar
                          name={from.name}
                          avatarUrl={from.avatarUrl}
                          size="xs"
                        />
                        <span className="font-semibold text-slate-900">
                          {from.name}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <Avatar
                          name={to.name}
                          avatarUrl={to.avatarUrl}
                          size="xs"
                        />
                        <span className="font-semibold text-slate-900">
                          {to.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-indigo-700 tabular-nums">
                          {formatMinorCurrency(t.amountMinor, trip.currency)}
                        </span>
                        <Button
                          size="sm"
                          onClick={() =>
                            setSettleTarget({
                              tripId: trip.id,
                              tripName: trip.name,
                              currency: trip.currency,
                              fromUser: {
                                id: from.userId,
                                name: from.name,
                                avatarUrl: from.avatarUrl,
                              },
                              toUser: {
                                id: to.userId,
                                name: to.name,
                                avatarUrl: to.avatarUrl,
                              },
                              suggestedAmountMinor: t.amountMinor,
                            })
                          }
                        >
                          Mark as Paid
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {settlements.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Settlement History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {settlements.map((s) => (
                  <div
                    key={s.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3",
                      s.status === "REVERSED" ? "opacity-55 bg-slate-50" : "bg-white"
                    )}
                  >
                    <div>
                      <p className="text-xs font-medium text-slate-900">
                        {s.fromUser.name} paid {s.toUser.name}{" "}
                        <span className="font-semibold tabular-nums">
                          {formatMinorCurrency(s.amountMinor, s.currency)}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatShortDate(s.settledAt)}
                        {s.note ? ` · ${s.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          s.status === "COMPLETED" ? "positive" : "outline"
                        }
                      >
                        {s.status}
                      </Badge>
                      {s.status === "COMPLETED" && isOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleReverseSettlement(s.id)}
                          title="Reverse settlement"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Members Tab */}
      {activeTab === "members" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                Trip Members ({ledger.balances.length})
              </CardTitle>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeMembers.length} active
                {inactiveCount > 0 ? ` · ${inactiveCount} inactive` : ""}
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {ledger.balances.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {m.name}
                        {m.userId === currentUserId && (
                          <span className="ml-1.5 text-xs font-normal text-slate-400">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {m.username && `@${m.username}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.userId === trip.createdById && (
                      <Badge variant="outline">Owner</Badge>
                    )}
                    <Badge
                      variant={m.status === "ACTIVE" ? "positive" : "outline"}
                    >
                      {m.status}
                    </Badge>
                    {m.userId !== trip.createdById &&
                      (isOwner || m.userId === currentUserId) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleToggleMemberStatus(
                            m.userId,
                            m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
                          )
                        }
                      >
                        {m.userId === currentUserId
                          ? m.status === "ACTIVE"
                            ? "Leave"
                            : "Rejoin"
                          : m.status === "ACTIVE"
                            ? "Deactivate"
                            : "Reactivate"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add or Invite Friends</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {memberMsg && (
                <div
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-medium",
                    memberMsg.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  )}
                >
                  {memberMsg.text}
                </div>
              )}

              {canOfferInvite && !inviteUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleGenerateInvite}
                  loading={generatingInvite}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Create an invite link for them
                </Button>
              )}

              <form onSubmit={handleAddMember} className="space-y-2.5">
                <p className="text-xs text-slate-500">
                  Add an existing Put Hisab friend by username:
                </p>
                <div className="flex gap-2">
                  <Input
                    required
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="friend_username"
                    value={friendUsername}
                    onChange={(e) => setFriendUsername(e.target.value)}
                    aria-label="Friend's username"
                  />
                  <Button type="submit" loading={addingMember}>
                    <UserPlus className="h-4 w-4" />
                    {addingMember ? "Adding…" : "Add"}
                  </Button>
                </div>
              </form>

              <div className="border-t border-slate-100 pt-4 space-y-2.5">
                <p className="text-xs text-slate-500">
                  Or generate a secure 7-day invitation link:
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGenerateInvite}
                  loading={generatingInvite}
                >
                  <Link2 className="h-4 w-4" />
                  {generatingInvite ? "Generating…" : "Generate Invite Link"}
                </Button>
                {inviteUrl && (
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
                    <input
                      readOnly
                      value={inviteUrl}
                      className="flex-1 bg-transparent text-xs text-slate-700 outline-none"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={handleCopyInvite}
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        "Copy"
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Activity Audit Log Tab */}
      {activeTab === "activity" && (
        <Card>
          <CardHeader>
            <CardTitle>Financial Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activityLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
              >
                <p className="text-xs text-slate-700">{log.summary}</p>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatShortDate(log.createdAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Edit Expense Dialog */}
      <Dialog
        open={Boolean(editingExpense)}
        onClose={() => setEditingExpense(null)}
        title="Edit Expense"
        className="sm:max-w-2xl"
      >
        {editingExpense && (
          <ExpenseForm
            trips={[
              {
                id: trip.id,
                name: trip.name,
                currency: trip.currency,
                members: activeMembers.map((m) => ({
                  userId: m.userId,
                  name: m.name,
                  avatarUrl: m.avatarUrl,
                })),
              },
            ]}
            currentUserId={currentUserId}
            initialExpense={editingExpense}
            onSuccess={() => {
              setEditingExpense(null);
              React.startTransition(() => {
                router.refresh();
              });
            }}
            onCancel={() => setEditingExpense(null)}
          />
        )}
      </Dialog>

      <SettleDialog
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
      />

      {/* Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.title ?? "Confirm"}
        description={confirmAction?.description}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmAction(null)}
            disabled={confirmBusy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={executeConfirmedAction}
            loading={confirmBusy}
          >
            {confirmBusy ? "Working..." : "Confirm"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
