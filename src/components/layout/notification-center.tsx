"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Clock,
  Flag,
  ReceiptText,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface AppNotificationItem {
  id: string;
  tripId: string | null;
  type: string;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

interface AndroidNotifyBridge {
  hasPermission?: () => boolean;
  requestPermission?: () => void;
  notifyAlert?: (id: string, title: string, body: string, path: string) => void;
}

function getAndroidBridge(): AndroidNotifyBridge | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { PutHisabNotify?: AndroidNotifyBridge };
  return w.PutHisabNotify ?? null;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString();
}

function NotificationIcon({ type }: { type: string }) {
  switch (type) {
    case "EXPENSE_FLAGGED":
      return <Flag className="h-4 w-4 text-warning" aria-hidden="true" />;
    case "PAYMENT_PENDING":
      return <Clock className="h-4 w-4 text-warning" aria-hidden="true" />;
    case "PAYMENT_CONFIRMED":
    case "PAYMENT_RECORDED":
      return (
        <CheckCircle2 className="h-4 w-4 text-positive" aria-hidden="true" />
      );
    case "TRIP_MEMBER_ADDED":
    case "TRIP_INVITE_JOINED":
      return <UserPlus className="h-4 w-4 text-sign" aria-hidden="true" />;
    default:
      return <ReceiptText className="h-4 w-4 text-sign" aria-hidden="true" />;
  }
}

export function useNotificationCenter() {
  const [notifications, setNotifications] = React.useState<
    AppNotificationItem[]
  >([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [pushSupported, setPushSupported] = React.useState(false);
  const [vapidPublicKey, setVapidPublicKey] = React.useState<string | null>(
    null
  );
  const [pushSubscribed, setPushSubscribed] = React.useState(false);
  const [androidHasPerm, setAndroidHasPerm] = React.useState<boolean | null>(
    null
  );
  const [browserPerm, setBrowserPerm] = React.useState<
    NotificationPermission | "unsupported"
  >("unsupported");
  const [togglingPush, setTogglingPush] = React.useState(false);

  const initializedRef = React.useRef(false);
  const seenIdsRef = React.useRef<Set<string>>(new Set());

  const refreshCapabilityState = React.useCallback(async () => {
    await Promise.resolve();
    const bridge = getAndroidBridge();
    if (bridge) {
      setAndroidHasPerm(Boolean(bridge.hasPermission?.()));
      return;
    }

    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserPerm("unsupported");
      return;
    }
    setBrowserPerm(Notification.permission);

    if ("serviceWorker" in navigator && "PushManager" in window) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setPushSubscribed(Boolean(sub));
      } catch {
        setPushSubscribed(false);
      }
    }
  }, []);

  const fetchNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const items: AppNotificationItem[] = Array.isArray(data.notifications)
        ? data.notifications
        : [];

      if (!initializedRef.current) {
        for (const item of items) {
          seenIdsRef.current.add(item.id);
        }
        initializedRef.current = true;
      } else {
        const bridge = getAndroidBridge();
        const newlyArrived = items.filter(
          (item) => !item.isRead && !seenIdsRef.current.has(item.id)
        );
        for (const item of items) {
          seenIdsRef.current.add(item.id);
        }
        for (const item of newlyArrived.slice(0, 3)) {
          if (bridge?.hasPermission?.() && bridge.notifyAlert) {
            bridge.notifyAlert(item.id, item.title, item.body, item.href);
          } else {
            toast(item.title, { description: item.body });
          }
        }
      }

      setNotifications(items);
      setUnreadCount(Number(data.unreadCount) || 0);
      setPushSupported(Boolean(data.pushSupported));
      setVapidPublicKey(
        typeof data.vapidPublicKey === "string" ? data.vapidPublicKey : null
      );
    } catch {
      // Offline or transient network error; skip silently.
    }
  }, []);

  React.useEffect(() => {
    const initTimer = setTimeout(() => {
      void refreshCapabilityState();
      void fetchNotifications();
    }, 0);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    }, 25_000);

    function handleFocusOrVisible() {
      if (document.visibilityState === "visible") {
        void refreshCapabilityState();
        void fetchNotifications();
      }
    }

    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
    };
  }, [fetchNotifications, refreshCapabilityState]);

  async function markRead(notificationId: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(Number(data.unreadCount) || 0);
      }
    } catch {
      // ignore
    }
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      // ignore
    }
  }

  async function enableAlerts() {
    const bridge = getAndroidBridge();
    if (bridge?.requestPermission) {
      bridge.requestPermission();
      setTimeout(() => {
        void refreshCapabilityState();
      }, 1000);
      return;
    }

    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }

    setTogglingPush(true);
    try {
      const permission = await Notification.requestPermission();
      setBrowserPerm(permission);
      if (permission !== "granted") {
        toast.error("Notification permission was blocked in browser settings.");
        return;
      }

      if (
        pushSupported &&
        vapidPublicKey &&
        "serviceWorker" in navigator &&
        "PushManager" in window
      ) {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }
        const json = sub.toJSON();
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          const res = await fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: json.endpoint,
              keys: {
                p256dh: json.keys.p256dh,
                auth: json.keys.auth,
              },
            }),
          });
          if (res.ok) {
            setPushSubscribed(true);
            toast.success("Push alerts enabled for this device");
            return;
          }
        }
      }

      toast.success("Notifications enabled");
    } catch {
      toast.error("Could not enable push notifications.");
    } finally {
      setTogglingPush(false);
    }
  }

  async function disablePush() {
    if (!("serviceWorker" in navigator)) return;
    setTogglingPush(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setPushSubscribed(false);
      toast.success("Push alerts turned off on this device");
    } catch {
      toast.error("Could not turn off push alerts");
    } finally {
      setTogglingPush(false);
    }
  }

  const setDialogOpen = React.useCallback(
    (next: boolean) => {
      setOpen(next);
      if (next) {
        void refreshCapabilityState();
        void fetchNotifications();
      }
    },
    [fetchNotifications, refreshCapabilityState]
  );

  return {
    notifications,
    unreadCount,
    open,
    setOpen: setDialogOpen,
    pushSupported,
    pushSubscribed,
    androidHasPerm,
    browserPerm,
    togglingPush,
    refresh: fetchNotifications,
    markRead,
    markAllRead,
    enableAlerts,
    disablePush,
  };
}

export function NotificationBellButton({
  unreadCount,
  onClick,
}: {
  unreadCount: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={
        unreadCount > 0
          ? `Notifications (${unreadCount} unread)`
          : "Notifications"
      }
      aria-label={
        unreadCount > 0
          ? `Open notifications (${unreadCount} unread)`
          : "Open notifications"
      }
      className="relative flex h-10 w-9 cursor-pointer items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Bell className="h-4 w-4" />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-1 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-black leading-none text-primary-foreground"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </button>
  );
}

export function NotificationDialog({
  center,
}: {
  center: ReturnType<typeof useNotificationCenter>;
}) {
  const router = useRouter();
  const isAndroidApk = center.androidHasPerm !== null;

  return (
    <Dialog
      open={center.open}
      onClose={() => center.setOpen(false)}
      title="Notifications"
      description="Expense updates, payment confirmations, and trip invites"
    >
      <div className="space-y-4">
        {/* Alert permission / Web Push bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-sm">
          {isAndroidApk ? (
            center.androidHasPerm ? (
              <div className="flex items-center gap-2 text-positive font-semibold">
                <BellRing className="h-4 w-4 shrink-0" />
                <span>Phone alerts active</span>
              </div>
            ) : (
              <>
                <span className="text-muted-foreground">
                  Allow phone alerts for new bills & payments
                </span>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void center.enableAlerts()}
                >
                  <BellRing className="h-3.5 w-3.5" />
                  Allow alerts
                </Button>
              </>
            )
          ) : center.pushSubscribed ? (
            <>
              <div className="flex items-center gap-2 text-positive font-semibold">
                <BellRing className="h-4 w-4 shrink-0" />
                <span>Push alerts on for this device</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={center.togglingPush}
                onClick={() => void center.disablePush()}
              >
                <BellOff className="h-3.5 w-3.5" />
                Turn off
              </Button>
            </>
          ) : center.browserPerm === "denied" ? (
            <span className="text-xs text-muted-foreground">
              Notifications are blocked in your browser site settings.
            </span>
          ) : center.pushSupported ? (
            <>
              <span className="text-muted-foreground">
                Get alerts even when the app is closed
              </span>
              <Button
                type="button"
                size="sm"
                loading={center.togglingPush}
                onClick={() => void center.enableAlerts()}
              >
                <BellRing className="h-3.5 w-3.5" />
                Enable push
              </Button>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              In-app notifications update automatically while using Put Hisab.
            </span>
          )}
        </div>

        {center.unreadCount > 0 && (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void center.markAllRead()}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          </div>
        )}

        {center.notifications.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <Bell className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-semibold">No notifications yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              You&apos;ll see updates here when friends add bills, flag expenses,
              or settle up.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
            {center.notifications.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!item.isRead) {
                      void center.markRead(item.id);
                    }
                    center.setOpen(false);
                    router.push(item.href || "/dashboard");
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-muted/70",
                    !item.isRead && "bg-primary/6"
                  )}
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <NotificationIcon type={item.type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-bold">{item.title}</p>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                  {!item.isRead && (
                    <span
                      aria-label="Unread"
                      className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
