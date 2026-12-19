import * as React from "react";
import { Undo2 } from "lucide-react";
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
  onReverse,
}: {
  items: T[];
  currentUserId: string;
  canReverse: (item: T) => boolean;
  onReverse: (item: T) => void;
}) {
  return (
    <ul className="divide-y divide-border">
      {items.map((s) => {
        const reversed = s.status === "REVERSED";
        const isAdvance = s.kind === "ADVANCE";
        const from = s.fromUser.id === currentUserId ? "You" : s.fromUser.name;
        const to = s.toUser.id === currentUserId ? "you" : s.toUser.name;
        return (
          <li
            key={s.id}
            className="flex min-h-16 items-center gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <div className="min-w-0 flex-1">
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
            {!reversed && canReverse(s) && (
              <Button
                variant="ghost"
                size="icon"
                title="Reverse this payment"
                aria-label={`Reverse: ${from} paid ${to}`}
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
