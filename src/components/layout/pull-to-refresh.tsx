"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

const TRIGGER_PX = 72;
const MAX_PX = 110;

/**
 * Pull down from the top of the page to reload its data. Only in the Android
 * app and installed web app: browsers already have their own pull to refresh.
 */
export function PullToRefresh() {
  const router = useRouter();
  const [enabled, setEnabled] = React.useState(false);
  const [pull, setPull] = React.useState(0);
  const [refreshing, startRefresh] = React.useTransition();

  React.useEffect(() => {
    const inApp =
      "PutHisabNotify" in window ||
      window.matchMedia("(display-mode: standalone)").matches;
    if (!inApp) return;
    const id = requestAnimationFrame(() => setEnabled(true));
    return () => cancelAnimationFrame(id);
  }, []);

  React.useEffect(() => {
    if (!enabled) return;
    let startY: number | null = null;
    let distance = 0;
    let armed = false;

    const onStart = (e: TouchEvent) => {
      const sheetOpen = document.querySelector(
        '[role="dialog"][data-state="open"]',
      );
      startY =
        window.scrollY <= 0 && e.touches.length === 1 && !sheetOpen
          ? e.touches[0].clientY
          : null;
      distance = 0;
      armed = false;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 0) {
        if (distance) setPull(0);
        distance = 0;
        return;
      }
      distance = Math.min(MAX_PX, dy * 0.5);
      if (distance >= TRIGGER_PX && !armed) {
        armed = true;
        haptic("tap");
      } else if (distance < TRIGGER_PX) {
        armed = false;
      }
      setPull(distance);
    };
    const onEnd = () => {
      if (startY !== null && distance >= TRIGGER_PX) {
        startRefresh(() => router.refresh());
      }
      startY = null;
      distance = 0;
      setPull(0);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled, router]);

  if (!enabled) return null;
  const visible = pull > 8 || refreshing;
  const offset = refreshing ? TRIGGER_PX * 0.75 : pull * 0.75;

  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+3.5rem)] z-40 -ml-5 flex h-10 w-10 items-center justify-center rounded-full bg-card text-sign shadow-lg ring-1 ring-border",
          visible ? "opacity-100" : "opacity-0",
          pull === 0 && "transition-[transform,opacity] duration-200",
        )}
        style={{ transform: `translateY(${offset - 20}px)` }}
      >
        <RefreshCw
          className={cn("h-5 w-5", refreshing && "animate-spin")}
          style={
            refreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }
          }
        />
      </div>
      <p role="status" className="sr-only">
        {refreshing ? "Refreshing" : ""}
      </p>
    </>
  );
}
