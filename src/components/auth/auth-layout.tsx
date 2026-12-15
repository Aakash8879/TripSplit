import * as React from "react";
import { ArrowRight, Compass } from "lucide-react";
import { cn } from "@/lib/utils";

const EXAMPLE_BALANCES = [
  { from: "Priya", to: "You", amount: "₹2,400" },
  { from: "Rahul", to: "You", amount: "₹1,150" },
  { from: "You", to: "Aman", amount: "₹600" },
];

export function AuthLayout({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden bg-indigo-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Brand className="text-white" iconClassName="bg-white text-indigo-700" />
        <div className="max-w-md">
          <p className="text-3xl font-semibold leading-tight tracking-tight">
            Know exactly who owes whom after every trip.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-indigo-100">
            Add expenses as you go. Put Hisab works out who should pay whom to
            settle everyone up.
          </p>
          <div
            aria-hidden="true"
            className="mt-8 divide-y divide-slate-100 rounded-xl bg-white px-5 text-slate-900 shadow-lg"
          >
            {EXAMPLE_BALANCES.map((row) => (
              <div
                key={row.from}
                className="flex items-center justify-between py-3.5 text-sm"
              >
                <span className="flex items-center gap-2 font-medium">
                  {row.from}
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  {row.to}
                </span>
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    row.to === "You" ? "text-emerald-600" : "text-rose-600"
                  )}
                >
                  {row.amount}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-indigo-200">
          Only people in a trip can see its expenses.
        </p>
      </aside>

      <main className="flex min-h-screen flex-col items-center px-5 py-10 sm:justify-center">
        <div className="w-full max-w-sm">
          <Brand
            className="mb-10 text-slate-900 lg:hidden"
            iconClassName="bg-indigo-600 text-white"
          />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          <div className="mt-1.5 text-sm text-slate-500">{description}</div>
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

function Brand({
  className,
  iconClassName,
}: {
  className: string;
  iconClassName: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-lg",
          iconClassName
        )}
      >
        <Compass className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="text-base font-semibold tracking-tight">Put Hisab</span>
    </div>
  );
}
