"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import {
  SettleDialog,
  type SettleDialogTarget,
} from "@/components/settlements/settle-dialog";
import { SettlementHistory } from "@/components/settlements/settlement-history";
import { TransferRow } from "@/components/settlements/transfer-row";
import { PageHeader } from "@/components/ui/page-header";
import { Signboard } from "@/components/ui/signboard";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

export interface SettlementHistoryItem {
  id: string;
  tripId: string;
  tripName: string;
  amountMinor: number;
  currency: string;
  kind?: string;
  status: string;
  note: string | null;
  settledAt: Date;
  /** True only when the viewer owns the trip. */
  canReverse: boolean;
  fromUser: { id: string; name: string; avatarUrl: string | null };
  toUser: { id: string; name: string; avatarUrl: string | null };
}

export function SettlementsView({
  currentUserId,
  outstandingTransfers,
  history,
}: {
  currentUserId: string;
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

  async function confirmReceipt(tripId: string, settlementId: string) {
    try {
      const res = await fetch(
        `/api/trips/${tripId}/settlements/${settlementId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "confirm" }),
        },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Could not confirm receipt");
        return;
      }
      toast.success("Payment confirmed");
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      toast.error("Network error while confirming receipt");
    }
  }

  async function confirmReverse() {
    if (!reverseTarget) return;
    setReversing(true);
    try {
      const res = await fetch(
        `/api/trips/${reverseTarget.tripId}/settlements/${reverseTarget.settlementId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reverse" }),
        },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          data.error || "Could not reverse the settlement. Please try again.",
        );
        return;
      }
      toast.success("Payment reversed");
      setReverseTarget(null);
      React.startTransition(() => {
        router.refresh();
      });
    } finally {
      setReversing(false);
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        title="Settle up"
        description="The fewest payments that clear every trip. Mark each one when the money has moved."
      />

      {outstandingTransfers.length === 0 ? (
        <Signboard>
          <h2 className="text-4xl font-black tracking-tight">
            Road clear. All settled.
          </h2>
          <p className="mt-2 text-lg text-white/90">
            Nobody owes anybody on any of your trips.
          </p>
        </Signboard>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              {outstandingTransfers.length}{" "}
              {outstandingTransfers.length === 1 ? "payment" : "payments"} to go
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {outstandingTransfers.map((item) => (
              <TransferRow
                key={`${item.tripId}-${item.fromUser.id}-${item.toUser.id}`}
                from={item.fromUser}
                to={item.toUser}
                currentUserId={currentUserId}
                amountMinor={item.transfer.amountMinor}
                currency={item.currency}
                trip={{ id: item.tripId, name: item.tripName }}
                detail={
                  <Link
                    href={`/trips/${item.tripId}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {item.tripName}
                  </Link>
                }
                onSettle={() =>
                  setSettleTarget({
                    tripId: item.tripId,
                    tripName: item.tripName,
                    currency: item.currency,
                    currentUserId,
                    fromUser: item.fromUser,
                    toUser: item.toUser,
                    suggestedAmountMinor: item.transfer.amountMinor,
                  })
                }
              />
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Payments so far</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-muted-foreground">
              Payments you mark as paid are kept here.
            </p>
          ) : (
            <SettlementHistory
              items={history}
              currentUserId={currentUserId}
              canConfirm={(s) => s.toUser.id === currentUserId || s.canReverse}
              onConfirm={(s) => void confirmReceipt(s.tripId, s.id)}
              canReverse={(s) =>
                s.canReverse ||
                (s.status === "PENDING" && s.fromUser.id === currentUserId)
              }
              onReverse={(s) =>
                setReverseTarget({ tripId: s.tripId, settlementId: s.id })
              }
            />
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
        title="Reverse this payment?"
        description="The amount will be owed again. The payment stays in the history as reversed."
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
            loading={reversing}
            onClick={confirmReverse}
          >
            Reverse payment
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
