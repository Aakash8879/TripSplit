"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  MapPin,
  PlusCircle,
  Scale,
  ArrowLeftRight,
  LogOut,
  Compass,
  KeyRound,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { RecoveryCodeDialog } from "@/components/auth/recovery-code-dialog";
import { Button } from "@/components/ui/button";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import type { AuthenticatedUser } from "@/lib/auth";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trips", label: "My Trips", icon: MapPin },
  { href: "/expenses/new", label: "Add Expense", icon: PlusCircle },
  { href: "/balances", label: "Balances", icon: Scale },
  { href: "/settlements", label: "Settlements", icon: ArrowLeftRight },
];

export function AppShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [recoveryOpen, setRecoveryOpen] = React.useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <NavigationProgress />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/90 bg-white">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-100">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
            <Compass className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              Put Hisab
            </span>
            <span className="text-[11px] text-slate-400 leading-none">
              Group Ledger
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-indigo-600" : "text-slate-400"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  @{user.username}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRecoveryOpen(true)}
              title="Password recovery code"
              aria-label="Password recovery code"
              className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer disabled:opacity-50"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/90 bg-white/95 backdrop-blur-xs px-4 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Compass className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Put Hisab
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Avatar name={user.name} avatarUrl={user.avatarUrl} size="xs" />
          <button
            type="button"
            onClick={() => setRecoveryOpen(true)}
            aria-label="Password recovery code"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {!user.hasRecoveryCode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-sm text-amber-900">
                Create a recovery code so you can get back in if you forget your
                password.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRecoveryOpen(true)}
              >
                Create code
              </Button>
            </div>
          )}
          {children}
        </div>
      </main>

      <RecoveryCodeDialog
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
        username={user.username}
        hasRecoveryCode={user.hasRecoveryCode}
      />

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs lg:hidden">
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10px] font-medium",
                  active ? "text-indigo-600" : "text-slate-500"
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label === "Add Expense" ? "Add" : item.label.replace("My ", "")}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
