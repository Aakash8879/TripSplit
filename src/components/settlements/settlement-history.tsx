import * as React from "react";
import { CheckCircle2, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatMinorCurrency, formatShortDate } from "@/lib/utils";

interface HistoryItem {
  id: string;
  amountMinor: number;
  currency: string;
  kind?: string;
  status: string;
  note: string | null;
  settledAt: Date;
  tripName?: string;
  fromUser: { id: string; name: string };
  toUser: { id: string; name: string };
}

export function SettlementHistory<T extends HistoryItem>({
  items,
  currentUserId,
  canReverse,
  canConfirm,
  onConfirm,
  onReverse,
}: {
  items: T[];
  currentUserId: string;
  canReverse: (item: T) => boolean;
  canConfirm?: (item: T) => boolean;
  onConfirm?: (item: T) => void;
  onReverse: (item: T) => void;
}) {
  return (
    <ul className="divide-y divide-border">
      {items.map((s) => {
        const reversed = s.status === "REVERSED";
        const pending = s.status === "PENDING";
        const isAdvance = s.kind === "ADVANCE";
        const from = s.fromUser.id === currentUserId ? "You" : s.fromUser.name;
        const to = s.toUser.id === currentUserId ? "you" : s.toUser.name;
        const allowConfirm = pending && canConfirm?.(s) && onConfirm;

        return (
          <li
            key={s.id}
            className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <div className="min-w-40 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={cn("font-semibold", reversed && "line-through")}>
                  {isAdvance
                    ? `${from} sent advance to ${to}`
                    : `${from} paid ${to}`}
                </p>
                {isAdvance && (
                  <Badge variant="outline" className="text-xs">
                    Pool / Advance
                  </Badge>
                )}
                {pending && (
                  <Badge variant="warning" className="text-xs">
                    Awaiting confirmation
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {[s.tripName, formatShortDate(s.settledAt), s.note]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>
            {reversed && <Badge variant="outline">Reversed</Badge>}
            <span
              className={cn(
                "text-lg font-extrabold tabular-nums",
                reversed && "text-muted-foreground line-through",
              )}
            >
              {formatMinorCurrency(s.amountMinor, s.currency)}
            </span>
            {allowConfirm && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onConfirm(s)}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                Confirm received
              </Button>
            )}
            {!reversed && canReverse(s) && (
              <Button
                variant="ghost"
                size="icon"
                title={pending ? "Cancel pending payment" : "Reverse this payment"}
                aria-label={`${pending ? "Cancel" : "Reverse"}: ${from} paid ${to}`}
                onClick={() => onReverse(s)}
              >
                <Undo2 className="h-4 w-4" />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
