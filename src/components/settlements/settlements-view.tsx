"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Dialog } from "@/components/ui/dialog";
import {
  SettleDialog,
  type SettleDialogTarget,
} from "@/components/settlements/settle-dialog";
import { cn, formatMinorCurrency, formatShortDate } from "@/lib/utils";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

export interface SettlementHistoryItem {
  id: string;
  tripId: string;
  tripName: string;
  amountMinor: number;
  currency: string;
  status: string;
  note: string | null;
  settledAt: Date;
  /** True only when the viewer owns the trip. */
  canReverse: boolean;
  fromUser: { id: string; name: string; avatarUrl: string | null };
  toUser: { id: string; name: string; avatarUrl: string | null };
}

export function SettlementsView({
  outstandingTransfers,
  history,
}: {
  outstandingTransfers: UserDashboardSummary["outstandingTransfers"];
  history: SettlementHistoryItem[];
}) {
  const router = useRouter();
  const [settleTarget, setSettleTarget] =
    React.useState<SettleDialogTarget | null>(null);
  const [reverseTarget, setReverseTarget] = React.useState<{
    tripId: string;
    settlementId: string;
  } | null>(null);
  const [reversing, setReversing] = React.useState(false);

  async function confirmReverse() {
    if (!reverseTarget) return;
    setReversing(true);
    try {
      const res = await fetch(
        `/api/trips/${reverseTarget.tripId}/settlements/${reverseTarget.settlementId}`,
        { method: "PATCH" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          data.error || "Could not reverse the settlement. Please try again."
        );
        return;
      }
      toast.success("Settlement reversed");
      setReverseTarget(null);
      React.startTransition(() => {
        router.refresh();
      });
    } finally {
      setReversing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Settlements
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Simplified transfers to settle all outstanding trip balances.
        </p>
      </div>

      {/* Recommended Transfers */}
      <Card>
        <CardHeader>
          <CardTitle>Recommended Transfers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {outstandingTransfers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="h-9 w-9 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-slate-900">
                Everything is settled
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                All friends are squared up across your trips.
              </p>
            </div>
          ) : (
            outstandingTransfers.map((item, idx) => (
              <div
                key={`${item.tripId}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 text-sm">
                    <Avatar
                      name={item.fromUser.name}
                      avatarUrl={item.fromUser.avatarUrl}
                      size="xs"
                    />
                    <span className="font-semibold text-slate-900">
                      {item.fromUser.name}
                    </span>
                    <span className="text-xs text-slate-400">owes</span>
                    <Avatar
                      name={item.toUser.name}
                      avatarUrl={item.toUser.avatarUrl}
                      size="xs"
                    />
                    <span className="font-semibold text-slate-900">
                      {item.toUser.name}
                    </span>
                  </div>
                  <Link
                    href={`/trips/${item.tripId}`}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-600"
                  >
                    {item.tripName}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-base font-semibold text-indigo-700 tabular-nums">
                    {formatMinorCurrency(
                      item.transfer.amountMinor,
                      item.currency
                    )}
                  </span>
                  <Button
                    size="sm"
                    onClick={() =>
                      setSettleTarget({
                        tripId: item.tripId,
                        tripName: item.tripName,
                        currency: item.currency,
                        fromUser: item.fromUser,
                        toUser: item.toUser,
                        suggestedAmountMinor: item.transfer.amountMinor,
                      })
                    }
                  >
                    Mark as Paid
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Settlement History */}
      <Card>
        <CardHeader>
          <CardTitle>Settlement History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {history.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No settlements recorded yet.
            </p>
          ) : (
            history.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3",
                  s.status === "REVERSED" ? "opacity-55 bg-slate-50" : "bg-white"
                )}
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {s.fromUser.name} paid {s.toUser.name}{" "}
                    <span className="font-semibold tabular-nums">
                      {formatMinorCurrency(s.amountMinor, s.currency)}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {s.tripName} · {formatShortDate(s.settledAt)}
                    {s.note ? ` · ${s.note}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Badge
                    variant={s.status === "COMPLETED" ? "positive" : "outline"}
                  >
                    {s.status}
                  </Badge>
                  {s.status === "COMPLETED" && s.canReverse && (
                    <Button
                      variant="ghost"
                      size="sm"
                      title="Reverse settlement"
                      onClick={() =>
                        setReverseTarget({ tripId: s.tripId, settlementId: s.id })
                      }
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <SettleDialog
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
      />

      <Dialog
        open={reverseTarget !== null}
        onClose={() => {
          if (!reversing) setReverseTarget(null);
        }}
        title="Reverse Settlement"
        description="This will mark the settlement as reversed and restore the trip balances."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={reversing}
            onClick={() => setReverseTarget(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={reversing}
            onClick={confirmReverse}
          >
            {reversing ? "Reversing..." : "Reverse Settlement"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
