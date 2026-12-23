"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MapPin,
  Plus,
  Scale,
  ArrowLeftRight,
  LogOut,
  KeyRound,
  Loader2,
  QrCode,
  ChevronRight,
  Download,
  UserRound,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BrandMark, MilestoneIcon } from "@/components/brand/brand-mark";
import { Avatar } from "@/components/ui/avatar";
import { RecoveryCodeDialog } from "@/components/auth/recovery-code-dialog";
import { UpiDialog } from "@/components/auth/upi-dialog";
import { OfflineSyncBanner } from "@/components/layout/offline-sync-banner";
import { Button } from "@/components/ui/button";
import { loadPage } from "@/lib/load-page";
import { useAppVersion } from "@/lib/app-version";
import { toast } from "sonner";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { PullToRefresh } from "@/components/layout/pull-to-refresh";
import { AppUpdatePrompt } from "@/components/layout/app-update";
import { ThemePicker } from "@/components/layout/theme-picker";
import {
  GetAppBanner,
  MobileBrowserDownloadButton,
  SidebarDownloadButton,
  useShowBrowserAppDownload,
} from "@/components/download/get-app-banner";
import {
  NotificationBellButton,
  NotificationDialog,
  useNotificationCenter,
} from "@/components/layout/notification-center";
import type { AuthenticatedUser } from "@/lib/auth";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Home",
    shortLabel: "Home",
    icon: LayoutDashboard,
  },
  { href: "/trips", label: "Trips", shortLabel: "Trips", icon: MapPin },
  {
    href: "/expenses/new",
    label: "Add expense",
    shortLabel: "Add",
    icon: Plus,
  },
  { href: "/balances", label: "Balances", shortLabel: "Balances", icon: Scale },
  {
    href: "/settlements",
    label: "Settle up",
    shortLabel: "Settle",
    icon: ArrowLeftRight,
  },
];

export function AppShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [recoveryOpen, setRecoveryOpen] = React.useState(false);
  const [upiOpen, setUpiOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const notifications = useNotificationCenter();
  const version = useAppVersion();

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      loadPage("/login");
    } catch {
      toast.error("Could not sign out. Check your connection and try again.");
      setLoggingOut(false);
    }
  }

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(href));

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <NavigationProgress />
      <PullToRefresh />
      <AppUpdatePrompt />
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar: the road, with a milestone beside the page you're on */}
      <aside className="hidden bg-road text-road-foreground lg:fixed lg:inset-y-0 lg:flex lg:w-60 lg:flex-col">
        <Link
          href="/dashboard"
          className="flex h-20 items-center px-6 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary"
        >
          <BrandMark />
        </Link>

        <nav aria-label="Main" className="relative flex-1 pl-6 pr-4 pt-2">
          <span
            aria-hidden="true"
            className="lane-y absolute bottom-6 left-[2.15rem] top-3 w-[3px] text-white/30"
          />
          <ul className="relative space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-12 items-center gap-4 rounded-lg pr-3 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                      active ? "text-white" : "text-white/75 hover:text-white",
                    )}
                  >
                    <span className="flex w-6 justify-center bg-road py-1">
                      {active ? (
                        <MilestoneIcon className="h-7" />
                      ) : (
                        <item.icon className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <SidebarDownloadButton />

        <div className="space-y-2 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <Link
              href="/profile"
              aria-current={pathname === "/profile" ? "page" : undefined}
              className="-m-1.5 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Avatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">
                  {user.name}
                </span>
                <span className="block truncate text-xs text-white/70">
                  Profile and friends
                </span>
              </span>
            </Link>
            <NotificationBellButton
              unreadCount={notifications.unreadCount}
              onClick={() => notifications.setOpen(true)}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-white/55">
              Put Hisab {version.label}
            </span>
            <AccountButtons
              onUpi={() => setUpiOpen(true)}
              hasUpi={Boolean(user.upiId)}
              onRecovery={() => setRecoveryOpen(true)}
              onLogout={handleLogout}
              loggingOut={loggingOut}
            />
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex min-h-14 short:static short:min-h-11 items-center justify-between bg-road pl-4 pr-2 pt-[env(safe-area-inset-top)] text-road-foreground lg:hidden">
        <Link href="/dashboard" className="min-w-0 shrink">
          <BrandMark />
        </Link>
        <div className="flex shrink-0 items-center gap-1">
          <MobileBrowserDownloadButton />
          <NotificationBellButton
            unreadCount={notifications.unreadCount}
            onClick={() => notifications.setOpen(true)}
          />
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label="Your account"
            className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Avatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
            {!user.upiId && (
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-road bg-primary"
              />
            )}
          </button>
        </div>
      </header>

      <main
        id="content"
        className="min-w-0 flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] short:pb-20 lg:pb-12 lg:pl-60"
      >
        <div className="mx-auto max-w-6xl 2xl:max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <GetAppBanner />
          <OfflineSyncBanner />
          {!user.hasRecoveryCode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-primary bg-primary/15 px-4 py-3">
              <p className="text-sm font-medium">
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

      <AccountSheet
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={user}
        loggingOut={loggingOut}
        onUpi={() => {
          setAccountOpen(false);
          setUpiOpen(true);
        }}
        onRecovery={() => {
          setAccountOpen(false);
          setRecoveryOpen(true);
        }}
        onLogout={handleLogout}
      />

      <UpiDialog
        open={upiOpen}
        onClose={() => setUpiOpen(false)}
        initialUpiId={user.upiId}
      />

      <NotificationDialog center={notifications} />

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-road pb-[env(safe-area-inset-bottom)] text-road-foreground lg:hidden"
      >
        <ul className="grid h-16 grid-cols-5 short:h-12">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const isAdd = item.href === "/expenses/new";
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-full flex-col items-center justify-end gap-1 pb-2 short:pb-1 text-xs font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                    active ? "text-primary" : "text-white/80",
                  )}
                >
                  {isAdd ? (
                    <span className="absolute -top-5 short:-top-3 flex h-14 w-14 short:h-11 short:w-11 items-center justify-center rounded-2xl border-4 border-background bg-primary text-primary-foreground">
                      <Plus className="h-6 w-6" aria-hidden="true" />
                    </span>
                  ) : (
                    <item.icon className="h-5 w-5" aria-hidden="true" />
                  )}
                  {item.shortLabel}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function AccountButtons({
  onUpi,
  hasUpi,
  onRecovery,
  onLogout,
  loggingOut,
}: {
  onUpi: () => void;
  hasUpi: boolean;
  onRecovery: () => void;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  const className =
    "relative flex h-10 w-9 cursor-pointer items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";
  return (
    <div className="flex">
      <button
        type="button"
        onClick={onUpi}
        title={hasUpi ? "Edit your UPI ID" : "Add your UPI ID for payments"}
        aria-label={
          hasUpi ? "Edit your UPI ID" : "Add your UPI ID for payments"
        }
        className={className}
      >
        <QrCode className="h-4 w-4" />
        {!hasUpi && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-2 h-1.5 w-1.5 rounded-full bg-primary"
          />
        )}
      </button>
      <button
        type="button"
        onClick={onRecovery}
        title="Password recovery code"
        aria-label="Password recovery code"
        className={className}
      >
        <KeyRound className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onLogout}
        disabled={loggingOut}
        title="Sign out"
        aria-label="Sign out"
        className={className}
      >
        {loggingOut ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <LogOut className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}

/** Phone account menu: one tap target in the top bar instead of three icons. */
function AccountSheet({
  open,
  onClose,
  user,
  loggingOut,
  onUpi,
  onRecovery,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  user: AuthenticatedUser;
  loggingOut: boolean;
  onUpi: () => void;
  onRecovery: () => void;
  onLogout: () => void;
}) {
  const showDownload = useShowBrowserAppDownload();
  const version = useAppVersion();
  const row =
    "flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-xl px-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50";
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={user.name}
      description={`@${user.username}`}
    >
      <ul className="-mx-2 space-y-1">
        <li>
          <Link href="/profile" onClick={onClose} className={row}>
            <UserRound
              className="h-5 w-5 shrink-0 text-sign"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Profile and friends</span>
              <span className="block text-sm text-muted-foreground">
                Your name and saved friends list
              </span>
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </li>
        {showDownload && (
          <li>
            <Link href="/download" onClick={onClose} className={row}>
              <Download
                className="h-5 w-5 shrink-0 text-sign"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Download mobile app</span>
                <span className="block text-sm text-muted-foreground">
                  Get Put Hisab for Android or iPhone
                </span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        )}
        <li>
          <button type="button" onClick={onUpi} className={row}>
            <QrCode className="h-5 w-5 shrink-0 text-sign" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">UPI ID</span>
              <span className="block truncate text-sm text-muted-foreground">
                {user.upiId ?? "Add it so friends can pay you in one tap"}
              </span>
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        </li>
        <li>
          <button type="button" onClick={onRecovery} className={row}>
            <KeyRound
              className="h-5 w-5 shrink-0 text-sign"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Recovery code</span>
              <span className="block text-sm text-muted-foreground">
                {user.hasRecoveryCode ? "Created" : "Not created yet"}
              </span>
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        </li>
        <li className="px-3 pb-2 pt-1">
          <p className="mb-2 text-sm font-bold">Appearance</p>
          <ThemePicker />
        </li>
        <li className="border-t border-border pt-1">
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className={cn(row, "text-negative")}
          >
            {loggingOut ? (
              <Loader2
                className="h-5 w-5 shrink-0 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <span className="font-bold">Sign out</span>
          </button>
        </li>
      </ul>
      <p className="mt-3 text-center text-xs font-medium text-muted-foreground">
        Put Hisab · {version.label}
      </p>
    </Dialog>
  );
}
