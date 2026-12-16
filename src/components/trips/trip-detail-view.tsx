"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clapperboard,
  FileDown,
  Link2,
  Plus,
  Share2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  ExpenseForm,
  type InitialExpenseData,
} from "@/components/expenses/expense-form";
import {
  SettleDialog,
  type SettleDialogTarget,
} from "@/components/settlements/settle-dialog";
import { SettlementHistory } from "@/components/settlements/settlement-history";
import { TransferRow } from "@/components/settlements/transfer-row";
import { TripFilmDialog } from "@/components/trip-film/trip-film-dialog";
import { BalanceChart } from "@/components/trips/balance-chart";
import { ExpenseRoad } from "@/components/trips/expense-road";
import { ExportDialog } from "@/components/trips/export-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Signboard } from "@/components/ui/signboard";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildTripFilm } from "@/lib/trip-film";
import { buildTripSummary, whatsAppShareUrl } from "@/lib/trip-summary";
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

  const [filmOpen, setFilmOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);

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
        setMemberMsg({
          type: "error",
          text: json.error || "Could not add friend",
        });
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
      title: "Delete this expense?",
      description: "Everyone's balance will be worked out again without it.",
    });
  }

  function handleReverseSettlement(settlementId: string) {
    setConfirmAction({
      type: "reverseSettlement",
      id: settlementId,
      title: "Reverse this payment?",
      description:
        "The amount will be owed again. The payment stays in the history as reversed.",
    });
  }

  async function executeConfirmedAction() {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction.type === "deleteExpense") {
        const res = await fetch(
          `/api/trips/${trip.id}/expenses/${confirmAction.id}`,
          { method: "DELETE" },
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
          { method: "PATCH" },
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error || "Could not reverse the settlement");
          return;
        }
        toast.success("Payment reversed");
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
    nextStatus: "ACTIVE" | "INACTIVE",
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
      nextStatus === "ACTIVE"
        ? "Added back to the trip"
        : "Removed from the trip",
    );
    React.startTransition(() => {
      router.refresh();
    });
  }

  const film = React.useMemo(() => buildTripFilm(data), [data]);

  async function handleShare() {
    const text = buildTripSummary(data);
    // Phones get their own share sheet; everywhere else goes to WhatsApp
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ text });
      } catch {
        // Closing the share sheet rejects too, and needs no message
      }
      return;
    }
    window.open(whatsAppShareUrl(text), "_blank", "noopener,noreferrer");
  }

  function startEditing(exp: TripWithLedger["expenses"][number]) {
    setEditingExpense({
      id: exp.id,
      tripId: trip.id,
      title: exp.title,
      description: exp.description,
      amountMinor: exp.amountMinor,
      currency: exp.currency,
      category: exp.category,
      splitMethod: exp.splitMethod as SplitMethodType,
      expenseDate: new Date(exp.expenseDate).toISOString().slice(0, 10),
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
    });
  }

  return (
    <div className="space-y-7">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-x-3 break-words">
            {trip.name}
            {trip.isArchived && <Badge variant="outline">Archived</Badge>}
          </span>
        }
        description={`${trip.destination}, ${formatDateRange(trip.startDate, trip.endDate)}`}
        action={
          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap">
            {film && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => setFilmOpen(true)}
              >
                <Clapperboard className="h-5 w-5" aria-hidden="true" />
                Watch trip film
              </Button>
            )}
            <Button
              size="lg"
              variant="outline"
              onClick={() => setExportOpen(true)}
            >
              <FileDown className="h-5 w-5" aria-hidden="true" />
              Export PDF
            </Button>
            {!trip.isArchived && (
              <Button
                asChild
                size="lg"
                className="order-first col-span-2 sm:order-none sm:col-span-1"
              >
                <Link href={`/expenses/new?tripId=${trip.id}`}>
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  Add expense
                </Link>
              </Button>
            )}
          </div>
        }
      />
      {trip.description && (
        <p className="-mt-4 max-w-prose whitespace-pre-line text-sm">
          {trip.description}
        </p>
      )}

      <Signboard aria-label="Trip summary">
        <div className="grid grid-cols-1 gap-x-12 gap-y-6 md:grid-cols-2">
          <div>
            <p className="text-lg font-bold text-white/90">
              {myBalance > 0
                ? "You get back"
                : myBalance < 0
                  ? "You need to pay"
                  : "Your balance"}
            </p>
            <p className="break-words text-4xl font-black leading-none tracking-tight tabular-nums min-[400px]:text-5xl sm:text-6xl">
              {myBalance === 0
                ? "Settled up"
                : (
                    <AnimatedMoney
                      amountMinor={Math.abs(myBalance)}
                      currency={trip.currency}
                    />
                  )}
            </p>
          </div>
          <dl className="space-y-2 border-t-2 border-white/30 pt-5 text-lg md:border-l-2 md:border-t-0 md:pl-10 md:pt-0">
            <SignFact label="Trip total">
              {formatMinorCurrency(ledger.totalExpenditureMinor, trip.currency)}
            </SignFact>
            {trip.budgetMinor ? (
              <SignFact
                label={
                  ledger.totalExpenditureMinor > trip.budgetMinor
                    ? "Over budget by"
                    : "Budget left"
                }
              >
                {formatMinorCurrency(
                  Math.abs(trip.budgetMinor - ledger.totalExpenditureMinor),
                  trip.currency,
                )}
              </SignFact>
            ) : null}
            <SignFact label="Your share">
              {formatMinorCurrency(
                balanceByUserId.get(currentUserId)?.totalShareMinor ?? 0,
                trip.currency,
              )}
            </SignFact>
          </dl>
        </div>
      </Signboard>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as TabKey)}
        className="space-y-6"
      >
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <TabsList>
            <TabsTrigger value="expenses">Expenses</TabsTrigger>
            <TabsTrigger value="balances">Balances</TabsTrigger>
            <TabsTrigger value="settlements">
              Settle up
              {ledger.suggestedTransfers.length > 0 && (
                <span className="rounded-md bg-primary px-1.5 text-xs font-bold leading-5 text-primary-foreground">
                  {ledger.suggestedTransfers.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="members">People</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="expenses">
          {expenses.length === 0 ? (
            <EmptyState
              title="The road starts here"
              description="Add the first hotel, meal or cab, and everyone's balance updates straight away."
              action={
                !trip.isArchived && (
                  <Button asChild>
                    <Link href={`/expenses/new?tripId=${trip.id}`}>
                      Add expense
                    </Link>
                  </Button>
                )
              }
            />
          ) : (
            <ExpenseRoad
              expenses={expenses}
              trip={trip}
              currentUserId={currentUserId}
              canDelete={isOwner}
              onEdit={startEditing}
              onDelete={handleDeleteExpense}
            />
          )}
        </TabsContent>

        <TabsContent value="balances">
          <Card>
            <CardHeader>
              <CardTitle>Who&apos;s ahead, who&apos;s behind</CardTitle>
            </CardHeader>
            <CardContent>
              <BalanceChart
                balances={ledger.balances}
                currency={trip.currency}
                currentUserId={currentUserId}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settlements" className="space-y-6">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>
                  {ledger.suggestedTransfers.length === 0
                    ? "Road clear. All settled."
                    : ledger.suggestedTransfers.length === 1
                      ? "One payment settles this trip"
                      : `${ledger.suggestedTransfers.length} payments settle this trip`}
                </CardTitle>
                {ledger.suggestedTransfers.length === 0 && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Nobody owes anybody on this trip.
                  </p>
                )}
              </div>
              {expenses.length > 0 && (
                <Button variant="outline" onClick={handleShare}>
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  Share hisab
                </Button>
              )}
            </CardHeader>
            {ledger.suggestedTransfers.length > 0 && (
              <CardContent className="divide-y divide-border">
                {ledger.suggestedTransfers.map((t) => {
                  const from = balanceByUserId.get(t.fromUserId);
                  const to = balanceByUserId.get(t.toUserId);
                  if (!from || !to) return null;
                  const fromUser = {
                    id: from.userId,
                    name: from.name,
                    avatarUrl: from.avatarUrl,
                  };
                  const toUser = {
                    id: to.userId,
                    name: to.name,
                    avatarUrl: to.avatarUrl,
                  };
                  return (
                    <TransferRow
                      key={`${t.fromUserId}-${t.toUserId}`}
                      from={fromUser}
                      to={toUser}
                      currentUserId={currentUserId}
                      amountMinor={t.amountMinor}
                      currency={trip.currency}
                      onSettle={() =>
                        setSettleTarget({
                          tripId: trip.id,
                          tripName: trip.name,
                          currency: trip.currency,
                          fromUser,
                          toUser,
                          suggestedAmountMinor: t.amountMinor,
                        })
                      }
                    />
                  );
                })}
              </CardContent>
            )}
          </Card>

          {settlements.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Payments so far</CardTitle>
              </CardHeader>
              <CardContent>
                <SettlementHistory
                  items={settlements}
                  currentUserId={currentUserId}
                  canReverse={() => isOwner}
                  onReverse={(s) => handleReverseSettlement(s.id)}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent
          value="members"
          className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2"
        >
          <Card>
            <CardHeader>
              <CardTitle>
                {activeMembers.length}{" "}
                {activeMembers.length === 1 ? "person" : "people"} on this trip
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {ledger.balances.map((m) => (
                <div
                  key={m.userId}
                  className="flex min-h-16 items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {m.name}
                        {m.userId === currentUserId && (
                          <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {m.username && `@${m.username}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.userId === trip.createdById && <Badge>Organiser</Badge>}
                    {m.status === "INACTIVE" && (
                      <Badge variant="outline">Left</Badge>
                    )}
                    {m.userId !== trip.createdById &&
                      (isOwner || m.userId === currentUserId) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleToggleMemberStatus(
                              m.userId,
                              m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                            )
                          }
                        >
                          {m.userId === currentUserId
                            ? m.status === "ACTIVE"
                              ? "Leave"
                              : "Rejoin"
                            : m.status === "ACTIVE"
                              ? "Remove"
                              : "Add back"}
                        </Button>
                      )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add friends</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {memberMsg && (
                <div
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm font-medium",
                    memberMsg.type === "success"
                      ? "border-positive/25 bg-positive/10 text-positive"
                      : "border-negative/25 bg-negative/8 text-negative",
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
                <Label htmlFor="friend-username">Their username</Label>
                <div className="flex gap-2">
                  <Input
                    required
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="friend_username"
                    value={friendUsername}
                    onChange={(e) => setFriendUsername(e.target.value)}
                    id="friend-username"
                  />
                  <Button type="submit" loading={addingMember}>
                    <UserPlus className="h-4 w-4" />
                    {addingMember ? "Adding…" : "Add"}
                  </Button>
                </div>
              </form>

              <div className="border-t border-border pt-4 space-y-2.5">
                <p className="text-sm text-muted-foreground">
                  Not on Put Hisab yet? Send a link they can use to join. It
                  works for 7 days.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGenerateInvite}
                  loading={generatingInvite}
                >
                  <Link2 className="h-4 w-4" />
                  Create invite link
                </Button>
                {inviteUrl && (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/60 p-2">
                    <input
                      readOnly
                      value={inviteUrl}
                      aria-label="Invite link"
                      onFocus={(e) => e.target.select()}
                      className="min-w-0 flex-1 bg-transparent text-sm outline-none"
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
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Everything that changed</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {activityLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <p className="min-w-0 break-words">{log.summary}</p>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {formatShortDate(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {film && (
        <TripFilmDialog
          film={film}
          open={filmOpen}
          onClose={() => setFilmOpen(false)}
        />
      )}

      <ExportDialog
        tripId={trip.id}
        people={ledger.balances}
        currentUserId={currentUserId}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      />

      {/* Edit Expense Dialog */}
      <Dialog
        open={Boolean(editingExpense)}
        onClose={() => setEditingExpense(null)}
        title="Edit expense"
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
            variant="destructive"
            onClick={executeConfirmedAction}
            loading={confirmBusy}
          >
            {confirmAction?.type === "deleteExpense"
              ? "Delete expense"
              : "Reverse payment"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function SignFact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-white/90">{label}</dt>
      <dd className="text-xl font-extrabold tabular-nums">{children}</dd>
    </div>
  );
}
