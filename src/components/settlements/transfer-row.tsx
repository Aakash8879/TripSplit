import * as React from "react";
import { MoveRight } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { formatMinorCurrency } from "@/lib/utils";

interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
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

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-1" aria-hidden="true">
        <Avatar name={from.name} avatarUrl={from.avatarUrl} size="sm" />
        <MoveRight className="h-4 w-4 text-muted-foreground" />
        <Avatar name={to.name} avatarUrl={to.avatarUrl} size="sm" />
      </div>
      <div className="min-w-36 flex-1">
        <p className="font-semibold leading-snug">{sentence}</p>
        {detail && (
          <div className="truncate text-sm text-muted-foreground">{detail}</div>
        )}
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span className="text-lg font-extrabold tabular-nums">
          {formatMinorCurrency(amountMinor, currency)}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={onSettle}
          aria-label={`Mark paid: ${sentence}`}
        >
          Mark paid
        </Button>
      </div>
    </div>
  );
}
