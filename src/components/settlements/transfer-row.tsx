import * as React from "react";
import { MoveRight, QrCode } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMinorCurrency } from "@/lib/utils";

interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
  upiId?: string | null;
  isGuest?: boolean;
}

/** "Rahul pays you ₹1,150", with the button that records it. */
export function TransferRow({
  from,
  to,
  currentUserId,
  amountMinor,
  currency,
  detail,
  onSettle,
}: {
  from: Person;
  to: Person;
  currentUserId: string;
  amountMinor: number;
  currency: string;
  detail?: React.ReactNode;
  onSettle: () => void;
}) {
  const sentence =
    from.id === currentUserId
      ? `You pay ${to.name}`
      : `${from.name} pays ${to.id === currentUserId ? "you" : to.name}`;
  const hasUpi = currency.toUpperCase() === "INR" && Boolean(to.upiId);
  const canPayNow = hasUpi && from.id === currentUserId;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-1" aria-hidden="true">
        <Avatar name={from.name} avatarUrl={from.avatarUrl} size="sm" />
        <MoveRight className="h-4 w-4 text-muted-foreground" />
        <Avatar name={to.name} avatarUrl={to.avatarUrl} size="sm" />
      </div>
      <div className="min-w-36 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold leading-snug">{sentence}</p>
          {hasUpi && (
            <Badge variant="outline" className="gap-1 text-xs">
              <QrCode className="h-3 w-3" aria-hidden="true" />
              UPI ready
            </Badge>
          )}
        </div>
        {detail && (
          <div className="truncate text-sm text-muted-foreground">{detail}</div>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
        <span className="text-lg font-extrabold tabular-nums">
          {formatMinorCurrency(amountMinor, currency)}
        </span>
        <Button
          size="sm"
          variant={canPayNow ? "primary" : "outline"}
          onClick={onSettle}
          aria-label={`${canPayNow ? "Pay via UPI or mark paid" : "Mark paid"}: ${sentence}`}
        >
          {canPayNow ? (
            <>
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              Pay / Settle
            </>
          ) : (
            "Mark paid"
          )}
        </Button>
      </div>
    </div>
  );
}
