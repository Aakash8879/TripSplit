import { cn, formatMinorCurrency } from "@/lib/utils";

/** A balance from one person's point of view. Says the direction in words, not only colour. */
export function BalanceText({
  amountMinor,
  currency,
  perspective = "me",
  className,
}: {
  amountMinor: number;
  currency: string;
  perspective?: "me" | "other";
  className?: string;
}) {
  if (amountMinor === 0) {
    return (
      <span className={cn("font-semibold text-muted-foreground", className)}>
        Settled up
      </span>
    );
  }
  const positive = amountMinor > 0;
  const verb =
    perspective === "me"
      ? positive
        ? "You get"
        : "You owe"
      : positive
        ? "Gets"
        : "Owes";
  return (
    <span
      className={cn(
        "font-bold tabular-nums",
        positive ? "text-positive" : "text-negative",
        className,
      )}
    >
      {verb} {formatMinorCurrency(Math.abs(amountMinor), currency)}
    </span>
  );
}
