import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { Button } from "@/components/ui/button";
import { SignRow, Signboard } from "@/components/ui/signboard";
import { cn, formatMinorCurrency } from "@/lib/utils";
import type {
  CurrencyTotals,
  UserDashboardSummary,
} from "@/lib/services/trip-ledger";

const MAX_ROWS = 4;

/** The big sign: your overall position, then each person like a town and its distance. */
export function BalanceSign({
  totals,
  people,
  hasTrips,
}: {
  totals: CurrencyTotals[];
  people: UserDashboardSummary["perFriendNet"];
  hasTrips: boolean;
}) {
  const open = totals
    .map((t) => ({ ...t, netMinor: t.owedToMeMinor - t.iOweMinor }))
    .filter((t) => t.owedToMeMinor > 0 || t.iOweMinor > 0);

  if (!hasTrips) {
    return (
      <Signboard>
        <h2 className="text-3xl font-black tracking-tight min-[400px]:text-4xl sm:text-5xl">
          Where to first?
        </h2>
        <p className="mt-2 max-w-md text-lg text-white/90">
          Start a trip, add your friends, and put every bill in one place.
        </p>
        <Button asChild size="lg" className="mt-6">
          <Link href="/trips?new=1">Create a trip</Link>
        </Button>
      </Signboard>
    );
  }

  if (open.length === 0) {
    return (
      <Signboard className="animate-sign-in">
        <h2 className="text-3xl font-black tracking-tight min-[400px]:text-4xl sm:text-5xl">
          Road clear. All settled.
        </h2>
        <p className="mt-2 text-lg text-white/90">
          You don&apos;t owe anyone, and nobody owes you.
        </p>
      </Signboard>
    );
  }

  const rows = people.slice(0, MAX_ROWS);
  const hidden = people.length - rows.length;

  return (
    <Signboard>
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-x-12 md:gap-y-6">
        <div className="space-y-5">
          {open.map((t, i) => (
            <div key={t.currency}>
              <h2 className="text-lg font-bold text-white/90">
                {t.netMinor > 0
                  ? "You get back"
                  : t.netMinor < 0
                    ? "You need to pay"
                    : "You're even overall"}
              </h2>
              <p
                className={cn(
                  "break-words font-black leading-none tracking-tight tabular-nums",
                  i === 0
                    ? "text-4xl min-[400px]:text-5xl sm:text-6xl"
                    : "text-2xl sm:text-3xl",
                )}
              >
                <AnimatedMoney
                  amountMinor={Math.abs(t.netMinor)}
                  currency={t.currency}
                />
              </p>
              {t.owedToMeMinor > 0 && t.iOweMinor > 0 && (
                <p className="mt-2 text-sm tabular-nums text-white/85">
                  {formatMinorCurrency(t.owedToMeMinor, t.currency)} coming in,{" "}
                  {formatMinorCurrency(t.iOweMinor, t.currency)} going out
                </p>
              )}
            </div>
          ))}
        </div>

        <ul className="space-y-4 border-t-2 border-white/30 pt-5 md:border-l-2 md:border-t-0 md:pl-10 md:pt-0">
          {rows.map((p) => {
            const incoming = p.netMinor > 0;
            const Arrow = incoming ? ArrowDownLeft : ArrowUpRight;
            return (
              <li key={`${p.tripId}-${p.userId}`}>
                <Link
                  href={`/trips/${p.tripId}`}
                  className="block rounded-md hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <SignRow
                    icon={
                      <Arrow
                        className="h-7 w-7 shrink-0"
                        strokeWidth={3}
                        aria-hidden="true"
                      />
                    }
                    label={p.name}
                    detail={`${incoming ? "pays you" : "you pay"}, ${p.tripName}`}
                    value={formatMinorCurrency(
                      Math.abs(p.netMinor),
                      p.currency,
                    )}
                  />
                </Link>
              </li>
            );
          })}
          {hidden > 0 && (
            <li>
              <Link
                href="/balances"
                className="text-sm font-bold underline underline-offset-4"
              >
                {hidden} more
              </Link>
            </li>
          )}
        </ul>
      </div>
    </Signboard>
  );
}
