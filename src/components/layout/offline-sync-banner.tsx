"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CloudUpload, RefreshCw, Trash2, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  listOfflineExpenses,
  markOfflineExpenseError,
  OFFLINE_QUEUE_EVENT,
  removeOfflineExpense,
  type PendingOfflineExpense,
} from "@/lib/offline-queue";
import { formatMinorCurrency } from "@/lib/utils";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getServerOnlineSnapshot() {
  return true;
}

export function OfflineSyncBanner() {
  const router = useRouter();
  const online = React.useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const [pending, setPending] = React.useState<PendingOfflineExpense[]>([]);
  const [syncing, setSyncing] = React.useState(false);
  const syncingRef = React.useRef(false);

  const refreshQueue = React.useCallback(async () => {
    const items = await listOfflineExpenses();
    setPending(items);
    return items;
  }, []);

  const syncAll = React.useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const items = await listOfflineExpenses();
    if (items.length === 0) {
      setPending([]);
      return;
    }

    syncingRef.current = true;
    setSyncing(true);
    let syncedCount = 0;

    try {
      for (const item of items) {
        try {
          const payload = { ...item.payload };

          if (item.receiptBlob) {
            const fd = new FormData();
            fd.append("file", item.receiptBlob, "receipt.jpg");
            const uploadRes = await fetch(
              `/api/trips/${item.tripId}/receipts`,
              { method: "POST", body: fd },
            );
            if (uploadRes.ok) {
              const uploaded = await uploadRes.json().catch(() => null);
              if (uploaded?.url) {
                payload.receiptUrl = uploaded.url;
              }
            }
          }

          const res = await fetch(`/api/trips/${item.tripId}/expenses`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (res.ok) {
            await removeOfflineExpense(item.id);
            syncedCount += 1;
          } else {
            const data = await res.json().catch(() => ({}));
            await markOfflineExpenseError(
              item.id,
              data.error || "Failed to sync",
            );
          }
        } catch {
          // Network dropped mid-sync; stop and wait for reconnect.
          break;
        }
      }

      await refreshQueue();
      if (syncedCount > 0) {
        toast.success(
          `Synced ${syncedCount} offline ${syncedCount === 1 ? "expense" : "expenses"}`,
        );
        React.startTransition(() => {
          router.refresh();
        });
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [refreshQueue, router]);

  React.useEffect(() => {
    let cancelled = false;

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => null);
    }

    listOfflineExpenses()
      .then((items) => {
        if (cancelled) return;
        setPending(items);
        if (items.length > 0 && navigator.onLine) {
          void syncAll();
        }
      })
      .catch(() => null);

    const handleOnline = () => {
      void syncAll();
    };
    const handleQueueChange = () => {
      void refreshQueue();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, handleQueueChange);
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, handleQueueChange);
    };
  }, [refreshQueue, syncAll]);

  if (online && pending.length === 0) return null;

  return (
    <div className="mb-6 space-y-2 rounded-xl border border-border bg-card px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          {!online ? (
            <>
              <WifiOff className="h-4 w-4 text-warning" aria-hidden="true" />
              <span>
                Offline mode — new expenses will be queued on this device
              </span>
            </>
          ) : (
            <>
              <CloudUpload
                className="h-4 w-4 text-sign"
                aria-hidden="true"
              />
              <span>
                {pending.length} offline{" "}
                {pending.length === 1 ? "expense" : "expenses"} waiting to sync
              </span>
            </>
          )}
        </div>
        {online && pending.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={syncing}
            onClick={() => void syncAll()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync now
          </Button>
        )}
      </div>

      {pending.length > 0 && (
        <ul className="divide-y divide-border border-t border-border pt-1">
          {pending.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-1.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {item.title}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {item.tripName}
                  </span>
                </p>
                {item.lastError && (
                  <p className="text-negative">{item.lastError}</p>
                )}
              </div>
              <span className="font-bold tabular-nums">
                {formatMinorCurrency(item.amountMinor, item.currency)}
              </span>
              <button
                type="button"
                onClick={() => void removeOfflineExpense(item.id)}
                aria-label={`Discard offline expense ${item.title}`}
                className="cursor-pointer rounded p-1 text-muted-foreground hover:text-negative"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
