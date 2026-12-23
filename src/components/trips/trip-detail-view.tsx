"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Clapperboard,
  ExternalLink,
  FileDown,
  Flag,
  Link2,
  Lock,
  Pencil,
  Plus,
  QrCode,
  Search,
  Settings,
  Share2,
  UserPlus,
  Wallet,
  X,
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
import { AdvanceDialog } from "@/components/settlements/advance-dialog";
import { SettlementHistory } from "@/components/settlements/settlement-history";
import { TransferRow } from "@/components/settlements/transfer-row";
import { TripFilmDialog } from "@/components/trip-film/trip-film-dialog";
import { BalanceChart } from "@/components/trips/balance-chart";
import { ExpenseRoad } from "@/components/trips/expense-road";
import { ExportDialog } from "@/components/trips/export-dialog";
import { TripSettingsDialog } from "@/components/trips/trip-settings-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Signboard } from "@/components/ui/signboard";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { isInternalReceiptUrl } from "@/lib/receipt-image";
import { buildTripFilm } from "@/lib/trip-film";
import { buildTripSummary, whatsAppShareUrl } from "@/lib/trip-summary";
import { getAndroidFiles } from "@/lib/native-bridge";
import { SavedFriendsPicker } from "@/components/trips/saved-friends-picker";
import {
  cn,
  formatDateRange,
  formatMinorCurrency,
  formatShortDate,
} from "@/lib/utils";
import type { TripWithLedger } from "@/lib/services/trip-ledger";
import type { SplitMethodType } from "@/lib/finance/engine";

type TabKey = "expenses" | "balances" | "settlements" | "members" | "activity";
type QuickFilterKey =
  "all" | "mine" | "paid_by_me" | "excluded" | "receipt" | "flagged";

export function TripDetailView({
  data,
  currentUserId,
  initialTab = "expenses",
}: {
  data: TripWithLedger;
  currentUserId: string;
  initialTab?: TabKey;
}) {
  const router = useRouter();
  const isOwner = data.trip.createdById === currentUserId;
  const [prevInitialTab, setPrevInitialTab] =
    React.useState<TabKey>(initialTab);
  const [activeTab, setActiveTab] = React.useState<TabKey>(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setActiveTab(initialTab);
  }

  const [filmOpen, setFilmOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [advanceOpen, setAdvanceOpen] = React.useState(false);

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

  // Search & filters for Expenses tab
  const [searchQuery, setSearchQuery] = React.useState("");
  const [quickFilter, setQuickFilter] = React.useState<QuickFilterKey>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("ALL");
  const [payerFilter, setPayerFilter] = React.useState<string>("ALL");

  // Receipt preview modal
  const [receiptPreview, setReceiptPreview] = React.useState<{
    title: string;
    url: string;
    amountMinor: number;
    currency: string;
    externalFailed?: boolean;
  } | null>(null);

  // Flag expense modal
  const [flagTarget, setFlagTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  const [flagReason, setFlagReason] = React.useState("");
  const [flagBusy, setFlagBusy] = React.useState(false);
  const [flagError, setFlagError] = React.useState<string | null>(null);

  // Add friend / Guest / Invite state
  const [friendUsername, setFriendUsername] = React.useState("");
  const [guestName, setGuestName] = React.useState("");
  const [guestUpiId, setGuestUpiId] = React.useState("");
  const [addingGuest, setAddingGuest] = React.useState(false);
  const [canOfferInvite, setCanOfferInvite] = React.useState(false);
  const [generatingInvite, setGeneratingInvite] = React.useState(false);
  const [claimingGuestId, setClaimingGuestId] = React.useState<string | null>(
    null,
  );
  const [inviteLabel, setInviteLabel] = React.useState<string | null>(null);
  const [editingGuest, setEditingGuest] = React.useState<{
    userId: string;
    name: string;
    upiId: string;
  } | null>(null);
  const [savingGuestEdit, setSavingGuestEdit] = React.useState(false);
  const [guestEditError, setGuestEditError] = React.useState<string | null>(
    null,
  );
  const [memberMsg, setMemberMsg] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [addingMember, setAddingMember] = React.useState(false);
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = React.useState(false);

  const { trip, ledger, expenses, settlements, activityLogs } = data;
  const activeMembers = ledger.balances.filter((b) => b.status === "ACTIVE");
  const memberIds = React.useMemo(
    () => new Set(ledger.balances.map((b) => b.userId)),
    [ledger.balances],
  );
  const [pickingUsername, setPickingUsername] = React.useState<string | null>(
    null,
  );
  const balanceByUserId = new Map(ledger.balances.map((b) => [b.userId, b]));
  const myBalance = balanceByUserId.get(currentUserId)?.netBalanceMinor ?? 0;

  const flaggedCount = React.useMemo(
    () => expenses.filter((e) => e.isFlagged).length,
    [expenses],
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    quickFilter !== "all" ||
    categoryFilter !== "ALL" ||
    payerFilter !== "ALL";

  const filteredExpenses = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (categoryFilter !== "ALL" && exp.category !== categoryFilter) {
        return false;
      }
      if (
        payerFilter !== "ALL" &&
        !exp.payers.some((p) => p.userId === payerFilter)
      ) {
        return false;
      }
      if (quickFilter === "mine") {
        const involved =
          exp.payers.some((p) => p.userId === currentUserId) ||
          exp.splits.some((s) => s.userId === currentUserId);
        if (!involved) return false;
      } else if (quickFilter === "paid_by_me") {
        if (!exp.payers.some((p) => p.userId === currentUserId)) return false;
      } else if (quickFilter === "excluded") {
        if (exp.splits.some((s) => s.userId === currentUserId)) return false;
      } else if (quickFilter === "receipt") {
        if (!exp.receiptUrl) return false;
      } else if (quickFilter === "flagged") {
        if (!exp.isFlagged) return false;
      }

      if (q) {
        const haystack = [
          exp.title,
          exp.description ?? "",
          exp.flagReason ?? "",
          ...exp.payers.map((p) => p.user.name),
          ...exp.participants.map((p) => p.user.name),
          ...exp.items.map((it) => it.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    expenses,
    searchQuery,
    quickFilter,
    categoryFilter,
    payerFilter,
    currentUserId,
  ]);

  const filteredTotalMinor = React.useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amountMinor, 0),
    [filteredExpenses],
  );

  function resetExpenseFilters() {
    setSearchQuery("");
    setQuickFilter("all");
    setCategoryFilter("ALL");
    setPayerFilter("ALL");
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    await addMemberByUsername(friendUsername);
  }

  async function addMemberByUsername(username: string) {
    setMemberMsg(null);
    setCanOfferInvite(false);
    setAddingMember(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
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

  async function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    setMemberMsg(null);
    setCanOfferInvite(false);
    setAddingGuest(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName,
          upiId: guestUpiId.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMemberMsg({
          type: "error",
          text: json.error || "Could not add guest",
        });
        return;
      }
      setGuestName("");
      setGuestUpiId("");
      setMemberMsg({
        type: "success",
        text: `${json.friend.name} added as a guest`,
      });
      toast.success(`${json.friend.name} added to trip`);
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setMemberMsg({ type: "error", text: "Network error" });
    } finally {
      setAddingGuest(false);
    }
  }

  async function handleSaveGuestEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingGuest) return;
    setGuestEditError(null);
    setSavingGuestEdit(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingGuest.userId,
          guestName: editingGuest.name,
          upiId: editingGuest.upiId.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGuestEditError(json.error || "Could not update guest");
        return;
      }
      toast.success("Guest updated");
      setEditingGuest(null);
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setGuestEditError("Network error");
    } finally {
      setSavingGuestEdit(false);
    }
  }

  async function handleGenerateInvite(guest?: {
    userId: string;
    name: string;
  }) {
    setMemberMsg(null);
    if (guest) {
      setClaimingGuestId(guest.userId);
    } else {
      setGeneratingInvite(true);
    }
    try {
      const res = await fetch(`/api/trips/${trip.id}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(guest ? { guestUserId: guest.userId } : {}),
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
      setInviteLabel(
        guest ? `Claim link for ${guest.name} (single use)` : null,
      );
      setCopiedInvite(false);
      if (guest) {
        toast.success(`Claim link ready for ${guest.name}`);
      }
    } catch {
      setMemberMsg({ type: "error", text: "Network error" });
    } finally {
      setGeneratingInvite(false);
      setClaimingGuestId(null);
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
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "reverse" }),
          },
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

  async function handleConfirmSettlement(settlementId: string) {
    try {
      const res = await fetch(
        `/api/trips/${trip.id}/settlements/${settlementId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "confirm" }),
        },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Could not confirm payment");
        return;
      }
      toast.success("Payment confirmed");
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      toast.error("Network error while confirming payment");
    }
  }

  async function handleUnlockExpenses() {
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: false }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Could not unlock trip");
        return;
      }
      toast.success("Expenses unlocked");
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      toast.error("Network error while unlocking trip");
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
    const android = getAndroidFiles();
    if (android) {
      android.shareText(text);
      return;
    }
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
      originalAmountMinor: exp.originalAmountMinor,
      originalCurrency: exp.originalCurrency,
      fxRateMicros: exp.fxRateMicros,
      taxMinor: exp.taxMinor,
      discountMinor: exp.discountMinor,
      isFlagged: exp.isFlagged,
      flagReason: exp.flagReason,
      payers: exp.payers.map((p) => ({
        userId: p.userId,
        amountPaidMinor: p.amountPaidMinor,
      })),
      splits: exp.splits.map((s) => ({
        userId: s.userId,
        amountOwedMinor: s.amountOwedMinor,
        percentageBps: s.percentageBps,
        shareWeightUnits: s.shareWeightUnits,
      })),
      items: exp.items.map((item) => ({
        id: item.id,
        name: item.name,
        amountMinor: item.amountMinor,
        assignees: item.assignees,
      })),
    });
  }

  async function handleSubmitFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!flagTarget) return;
    setFlagError(null);
    setFlagBusy(true);
    try {
      const res = await fetch(
        `/api/trips/${trip.id}/expenses/${flagTarget.id}/flag`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ flagged: true, reason: flagReason }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFlagError(json.error || "Could not flag expense");
        return;
      }
      toast.success("Expense flagged for review");
      setFlagTarget(null);
      setFlagReason("");
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setFlagError("Network error while flagging expense");
    } finally {
      setFlagBusy(false);
    }
  }

  async function handleResolveFlag(expenseId: string) {
    try {
      const res = await fetch(
        `/api/trips/${trip.id}/expenses/${expenseId}/flag`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ flagged: false }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not resolve flag");
        return;
      }
      toast.success("Flag resolved");
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      toast.error("Network error while resolving flag");
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-x-3 break-words">
            {trip.name}
            {trip.isArchived && <Badge variant="outline">Archived</Badge>}
            {trip.isLocked && (
              <Badge variant="outline" className="gap-1">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Locked
              </Badge>
            )}
          </span>
        }
        description={`${trip.destination}, ${formatDateRange(trip.startDate, trip.endDate)}`}
        action={
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {film && (
              <Button
                size="lg"
                variant="outline"
                className="flex-1 basis-0 max-sm:h-auto max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-2.5 max-sm:text-xs sm:flex-initial sm:basis-auto"
                aria-label="Watch trip film"
                onClick={() => setFilmOpen(true)}
              >
                <Clapperboard className="h-5 w-5" aria-hidden="true" />
                <span className="sm:hidden">Film</span>
                <span className="max-sm:hidden">Watch trip film</span>
              </Button>
            )}
            <Button
              size="lg"
              variant="outline"
              className="flex-1 basis-0 max-sm:h-auto max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-2.5 max-sm:text-xs sm:flex-initial sm:basis-auto"
              aria-label="Export PDF"
              onClick={() => setExportOpen(true)}
            >
              <FileDown className="h-5 w-5" aria-hidden="true" />
              <span className="sm:hidden">PDF</span>
              <span className="max-sm:hidden">Export PDF</span>
            </Button>
            {isOwner && (
              <Button
                size="lg"
                variant="outline"
                className="flex-1 basis-0 max-sm:h-auto max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-2.5 max-sm:text-xs sm:flex-initial sm:basis-auto"
                aria-label="Trip settings"
                onClick={() => setSettingsOpen(true)}
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
                <span className="sm:hidden">Settings</span>
                <span className="max-sm:hidden">Trip settings</span>
              </Button>
            )}
            {!trip.isArchived && !trip.isLocked && (
              <Button
                asChild
                size="lg"
                className="order-first w-full sm:order-none sm:w-auto"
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
      {trip.isLocked && !trip.isArchived && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/60 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-semibold">
            <Lock
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>
              Expenses are locked for final settlement — Settle up remains open.
            </span>
          </div>
          {isOwner && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleUnlockExpenses()}
            >
              Unlock expenses
            </Button>
          )}
        </div>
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
              {myBalance === 0 ? (
                "Settled up"
              ) : (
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
            <TabsTrigger value="expenses">
              Expenses
              {flaggedCount > 0 && (
                <span className="rounded-md bg-warning/20 px-1.5 text-xs font-bold leading-5 text-warning-foreground">
                  {flaggedCount}
                </span>
              )}
            </TabsTrigger>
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

        <TabsContent value="expenses" className="space-y-5">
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
            <>
              {/* Search & Filter Toolbar */}
              <div className="space-y-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[minmax(0,1fr)_11rem_11rem]">
                  <div className="relative col-span-2 sm:col-span-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      placeholder="Search bills, items, notes, or friend…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-8"
                      aria-label="Search expenses"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <Select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                  >
                    <option value="ALL">All categories</option>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </Select>

                  <Select
                    value={payerFilter}
                    onChange={(e) => setPayerFilter(e.target.value)}
                    aria-label="Filter by payer"
                  >
                    <option value="ALL">Paid by anyone</option>
                    {ledger.balances.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        Paid by {m.userId === currentUserId ? "you" : m.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="-mx-3.5 flex items-center gap-1.5 overflow-x-auto px-3.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "mine", label: "Involves me" },
                        { id: "paid_by_me", label: "Paid by me" },
                        { id: "excluded", label: "Not in split" },
                        { id: "receipt", label: "Has receipt" },
                        {
                          id: "flagged",
                          label:
                            flaggedCount > 0
                              ? `Flagged (${flaggedCount})`
                              : "Flagged",
                        },
                      ] as const
                    ).map((pill) => {
                      const active = quickFilter === pill.id;
                      return (
                        <button
                          key={pill.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setQuickFilter(pill.id)}
                          className={cn(
                            "h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors pointer-coarse:h-10",
                            active
                              ? "border-foreground bg-primary/25 text-foreground"
                              : "border-border bg-background text-muted-foreground hover:bg-muted",
                          )}
                        >
                          {pill.label}
                        </button>
                      );
                    })}
                  </div>

                  {hasActiveFilters && (
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-semibold tabular-nums text-muted-foreground">
                        {filteredExpenses.length} of {expenses.length} ·{" "}
                        {formatMinorCurrency(filteredTotalMinor, trip.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={resetExpenseFilters}
                        className="cursor-pointer font-bold text-sign underline-offset-4 hover:underline"
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {filteredExpenses.length === 0 ? (
                <EmptyState
                  title="No matching expenses"
                  description="Try clearing your search or changing the active filters."
                  action={
                    <Button variant="outline" onClick={resetExpenseFilters}>
                      Clear filters
                    </Button>
                  }
                />
              ) : (
                <ExpenseRoad
                  expenses={filteredExpenses}
                  trip={trip}
                  currentUserId={currentUserId}
                  canDelete={(exp) =>
                    isOwner || exp.createdBy.id === currentUserId
                  }
                  readOnly={trip.isArchived || trip.isLocked}
                  onEdit={startEditing}
                  onDelete={handleDeleteExpense}
                  onViewReceipt={(exp) => {
                    if (!exp.receiptUrl) return;
                    setReceiptPreview({
                      title: exp.title,
                      url: exp.receiptUrl,
                      amountMinor: exp.amountMinor,
                      currency: exp.currency,
                    });
                  }}
                  onFlag={(exp) => {
                    setFlagError(null);
                    setFlagReason("");
                    setFlagTarget({ id: exp.id, title: exp.title });
                  }}
                  onResolveFlag={handleResolveFlag}
                />
              )}
            </>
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
          {flaggedCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
              <div className="flex items-center gap-2.5">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <p className="font-semibold">
                  {flaggedCount === 1
                    ? "1 expense is flagged for review"
                    : `${flaggedCount} expenses are flagged for review`}{" "}
                  — check before final payments.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuickFilter("flagged");
                  setActiveTab("expenses");
                }}
              >
                Review flagged
              </Button>
            </div>
          )}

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
              <div className="flex flex-wrap gap-2">
                {activeMembers.length >= 2 && (
                  <Button
                    variant="outline"
                    onClick={() => setAdvanceOpen(true)}
                  >
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                    Add advance / kitty
                  </Button>
                )}
                {expenses.length > 0 && (
                  <Button variant="outline" onClick={handleShare}>
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    Share hisab
                  </Button>
                )}
              </div>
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
                    upiId: from.upiId,
                    isGuest: from.isGuest,
                  };
                  const toUser = {
                    id: to.userId,
                    name: to.name,
                    avatarUrl: to.avatarUrl,
                    upiId: to.upiId,
                    isGuest: to.isGuest,
                  };
                  const pendingMinor = settlements
                    .filter(
                      (s) =>
                        s.status === "PENDING" &&
                        s.fromUserId === t.fromUserId &&
                        s.toUserId === t.toUserId,
                    )
                    .reduce((acc, s) => acc + s.amountMinor, 0);
                  return (
                    <TransferRow
                      key={`${t.fromUserId}-${t.toUserId}`}
                      from={fromUser}
                      to={toUser}
                      currentUserId={currentUserId}
                      amountMinor={t.amountMinor}
                      currency={trip.currency}
                      trip={{ id: trip.id, name: trip.name }}
                      detail={
                        pendingMinor > 0
                          ? `${formatMinorCurrency(pendingMinor, trip.currency)} awaiting confirmation below`
                          : undefined
                      }
                      onSettle={() =>
                        setSettleTarget({
                          tripId: trip.id,
                          tripName: trip.name,
                          currency: trip.currency,
                          currentUserId,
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

          {ledger.totalAdvancesMinor > 0 && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Trip pool &amp; advances</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Total collected:{" "}
                    <span className="font-bold tabular-nums text-foreground">
                      {formatMinorCurrency(
                        ledger.totalAdvancesMinor,
                        trip.currency,
                      )}
                    </span>
                  </p>
                </div>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {ledger.poolHolders.map((h) => (
                  <div
                    key={h.userId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={h.name} avatarUrl={h.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {h.userId === currentUserId ? "You" : h.name}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Received{" "}
                          {formatMinorCurrency(
                            h.advancesReceivedMinor,
                            trip.currency,
                          )}{" "}
                          · Paid bills{" "}
                          {formatMinorCurrency(h.totalPaidMinor, trip.currency)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        h.remainingPoolMinor > 0 ? "positive" : "outline"
                      }
                      className="tabular-nums"
                    >
                      {h.remainingPoolMinor > 0
                        ? `${formatMinorCurrency(h.remainingPoolMinor, trip.currency)} left in pool`
                        : h.remainingPoolMinor === 0
                          ? "Pool fully spent"
                          : `${formatMinorCurrency(Math.abs(h.remainingPoolMinor), trip.currency)} spent past pool`}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {settlements.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Payments so far</CardTitle>
              </CardHeader>
              <CardContent>
                <SettlementHistory
                  items={settlements}
                  currentUserId={currentUserId}
                  canConfirm={(s) => s.toUser.id === currentUserId || isOwner}
                  onConfirm={(s) => void handleConfirmSettlement(s.id)}
                  canReverse={(s) =>
                    isOwner ||
                    (s.status === "PENDING" && s.fromUser.id === currentUserId)
                  }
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
                  className="flex min-h-16 flex-wrap items-center justify-between gap-2.5 py-3 sm:gap-3"
                >
                  <div className="flex min-w-44 flex-1 items-center gap-3">
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold">
                          {m.name}
                          {m.userId === currentUserId && (
                            <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                              (you)
                            </span>
                          )}
                        </p>
                        {m.isGuest && <Badge variant="outline">Guest</Badge>}
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {m.username
                          ? `@${m.username}`
                          : m.isGuest
                            ? "No account yet"
                            : ""}
                        {m.upiId ? ` · UPI: ${m.upiId}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {m.userId === trip.createdById && <Badge>Organiser</Badge>}
                    {m.status === "INACTIVE" && (
                      <Badge variant="outline">Left</Badge>
                    )}
                    {m.isGuest && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setGuestEditError(null);
                            setEditingGuest({
                              userId: m.userId,
                              name: m.name,
                              upiId: m.upiId ?? "",
                            });
                          }}
                          aria-label={`Edit guest ${m.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={claimingGuestId === m.userId}
                          onClick={() =>
                            void handleGenerateInvite({
                              userId: m.userId,
                              name: m.name,
                            })
                          }
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          Claim link
                        </Button>
                      </>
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
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setGuestName(friendUsername.replace(/^@/, "").trim());
                      setCanOfferInvite(false);
                      setMemberMsg(null);
                    }}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add as guest now
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleGenerateInvite()}
                    loading={generatingInvite}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Create an invite link
                  </Button>
                </div>
              )}

              <form onSubmit={handleAddGuest} className="space-y-2.5">
                <Label htmlFor="guest-name">
                  Add a guest (no account needed)
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    required
                    placeholder="Friend's name (e.g. Rohan)"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    id="guest-name"
                  />
                  <Input
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="UPI ID (optional)"
                    value={guestUpiId}
                    onChange={(e) => setGuestUpiId(e.target.value)}
                    aria-label="Guest UPI ID (optional)"
                  />
                  <Button
                    type="submit"
                    loading={addingGuest}
                    className="shrink-0"
                  >
                    <UserPlus className="h-4 w-4" />
                    {addingGuest ? "Adding…" : "Add guest"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Split bills with them right away. Send a Claim link anytime if
                  they create an account later.
                </p>
              </form>

              <div className="border-t border-border pt-4">
                <SavedFriendsPicker
                  mode="add"
                  hiddenIds={memberIds}
                  busyUsername={pickingUsername}
                  onPick={async (f) => {
                    setPickingUsername(f.username);
                    await addMemberByUsername(f.username);
                    setPickingUsername(null);
                  }}
                />
              </div>

              <form
                onSubmit={handleAddMember}
                className="space-y-2.5 border-t border-border pt-4"
              >
                <Label htmlFor="friend-username">
                  Or add by Put Hisab username
                </Label>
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
                  <Button
                    type="submit"
                    variant="outline"
                    loading={addingMember}
                    className="shrink-0"
                  >
                    <UserPlus className="h-4 w-4" />
                    {addingMember ? "Adding…" : "Add"}
                  </Button>
                </div>
              </form>

              <div className="border-t border-border pt-4 space-y-2.5">
                <p className="text-sm text-muted-foreground">
                  Or send a general invite link they can use to join. It works
                  for 7 days.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleGenerateInvite()}
                  loading={generatingInvite}
                >
                  <Link2 className="h-4 w-4" />
                  Create invite link
                </Button>
                {inviteUrl && (
                  <div className="space-y-1.5">
                    {inviteLabel && (
                      <p className="text-xs font-semibold text-sign">
                        {inviteLabel}
                      </p>
                    )}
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
                {activityLogs.map((log) => {
                  let changes: string[] = [];
                  if (log.metadataJson) {
                    try {
                      const parsed = JSON.parse(log.metadataJson) as {
                        changes?: unknown;
                      };
                      if (Array.isArray(parsed.changes)) {
                        changes = parsed.changes.filter(
                          (c): c is string => typeof c === "string",
                        );
                      }
                    } catch {
                      // ignore malformed metadata
                    }
                  }
                  return (
                    <li
                      key={log.id}
                      className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="min-w-0 break-words">{log.summary}</p>
                        <span className="shrink-0 text-sm text-muted-foreground">
                          {formatShortDate(log.createdAt)}
                        </span>
                      </div>
                      {changes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {changes.map((c, idx) => (
                            <span
                              key={idx}
                              className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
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
                  isGuest: m.isGuest,
                })),
                presets: data.presets,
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

      <AdvanceDialog
        open={advanceOpen}
        tripId={trip.id}
        tripName={trip.name}
        currency={trip.currency}
        members={activeMembers}
        currentUserId={currentUserId}
        defaultHolderId={trip.createdById}
        onClose={() => setAdvanceOpen(false)}
      />

      <TripSettingsDialog
        open={settingsOpen}
        trip={trip}
        members={ledger.balances}
        currentUserId={currentUserId}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Edit Guest Dialog */}
      <Dialog
        open={Boolean(editingGuest)}
        onClose={() => setEditingGuest(null)}
        title="Edit guest"
        description="Update their display name or UPI ID for INR settlements."
      >
        {editingGuest && (
          <form onSubmit={handleSaveGuestEdit} className="space-y-4">
            {guestEditError && (
              <p
                role="alert"
                className="rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative"
              >
                {guestEditError}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="edit-guest-name">Name</Label>
              <Input
                id="edit-guest-name"
                required
                value={editingGuest.name}
                onChange={(e) =>
                  setEditingGuest((prev) =>
                    prev ? { ...prev, name: e.target.value } : null,
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-guest-upi">UPI ID (optional)</Label>
              <Input
                id="edit-guest-upi"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                placeholder="name@okicici"
                value={editingGuest.upiId}
                onChange={(e) =>
                  setEditingGuest((prev) =>
                    prev ? { ...prev, upiId: e.target.value } : null,
                  )
                }
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={savingGuestEdit}
                onClick={() => setEditingGuest(null)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={savingGuestEdit}>
                <QrCode className="h-4 w-4" />
                Save
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Flag Expense Dialog */}
      <Dialog
        open={Boolean(flagTarget)}
        onClose={() => {
          if (!flagBusy) setFlagTarget(null);
        }}
        title="Flag expense for review"
        description={
          flagTarget
            ? `Let the group know what needs checking on "${flagTarget.title}".`
            : undefined
        }
      >
        <form onSubmit={handleSubmitFlag} className="space-y-4">
          {flagError && (
            <p
              role="alert"
              className="rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative"
            >
              {flagError}
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="flag-reason">What looks off?</Label>
            <Input
              id="flag-reason"
              required
              placeholder="e.g. Cab was ₹1,200 not ₹2,100, or I wasn't in this split"
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={flagBusy}
              onClick={() => setFlagTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={flagBusy}>
              <Flag className="h-4 w-4" />
              Flag expense
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Receipt Preview Dialog */}
      <Dialog
        open={Boolean(receiptPreview)}
        onClose={() => setReceiptPreview(null)}
        title={receiptPreview ? `Receipt · ${receiptPreview.title}` : "Receipt"}
        description={
          receiptPreview
            ? formatMinorCurrency(
                receiptPreview.amountMinor,
                receiptPreview.currency,
              )
            : undefined
        }
        className="sm:max-w-xl"
      >
        {receiptPreview && (
          <div className="space-y-4">
            {!receiptPreview.externalFailed ? (
              <div className="overflow-hidden rounded-xl border border-border bg-muted/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receiptPreview.url}
                  alt={`Receipt for ${receiptPreview.title}`}
                  onError={() =>
                    setReceiptPreview((prev) =>
                      prev ? { ...prev, externalFailed: true } : null,
                    )
                  }
                  className="max-h-[65vh] w-full object-contain"
                />
              </div>
            ) : (
              <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                This receipt is an external link that couldn&apos;t be previewed
                inline.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!isInternalReceiptUrl(receiptPreview.url) ? (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={receiptPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open link
                  </a>
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Stored privately for trip members
                </span>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setReceiptPreview(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>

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
