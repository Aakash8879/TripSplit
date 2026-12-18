import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BalanceText } from "@/components/ui/money";
import { cn, formatMinorCurrency } from "@/lib/utils";
import type { MemberBalance } from "@/lib/finance/engine";

/** Each member's balance as a bar leaving the centre line: owes left, gets right. */
export function BalanceChart({
  balances,
  currency,
  currentUserId,
}: {
  balances: MemberBalance[];
  currency: string;
  currentUserId: string;
}) {
  const max = Math.max(...balances.map((b) => Math.abs(b.netBalanceMinor)), 1);
  const sorted = [...balances].sort(
    (a, b) => b.netBalanceMinor - a.netBalanceMinor,
  );

  return (
    <ul className="divide-y divide-border">
      {sorted.map((b) => {
        const isMe = b.userId === currentUserId;
        const width = `${(Math.abs(b.netBalanceMinor) / max) * 50}%`;
        return (
          <li
            key={b.userId}
            className="grid items-center gap-x-6 gap-y-2.5 py-4 first:pt-1 last:pb-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_10rem]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={b.name} avatarUrl={b.avatarUrl} size="md" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-bold">
                  <span className="truncate">{isMe ? "You" : b.name}</span>
                  {b.isGuest && <Badge variant="outline">Guest</Badge>}
                  {b.status === "INACTIVE" && (
                    <Badge variant="outline">Left</Badge>
                  )}
                </p>
                <p className="text-sm tabular-nums text-muted-foreground">
                  Paid {formatMinorCurrency(b.totalPaidMinor, currency)}, share{" "}
                  {formatMinorCurrency(b.totalShareMinor, currency)}
                </p>
              </div>
              <BalanceText
                amountMinor={b.netBalanceMinor}
                currency={currency}
                perspective={isMe ? "me" : "other"}
                className="shrink-0 md:hidden"
              />
            </div>

            <div className="relative h-4" aria-hidden="true">
              <span className="lane-x absolute inset-x-0 top-1/2 h-px text-input" />
              <span className="absolute inset-y-[-4px] left-1/2 w-0.5 -translate-x-1/2 bg-road" />
              {b.netBalanceMinor !== 0 && (
                <span
                  className={cn(
                    "absolute inset-y-0 min-w-1.5",
                    b.netBalanceMinor > 0
                      ? "left-1/2 rounded-r-full bg-positive"
                      : "right-1/2 rounded-l-full bg-negative",
                  )}
                  style={{ width }}
                />
              )}
            </div>

            <BalanceText
              amountMinor={b.netBalanceMinor}
              currency={currency}
              perspective={isMe ? "me" : "other"}
              className="text-right text-lg max-md:hidden"
            />
          </li>
        );
      })}
    </ul>
  );
}
