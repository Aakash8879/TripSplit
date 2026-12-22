"use client";

import * as React from "react";
import Link from "next/link";
import { Smartphone, X } from "lucide-react";
import { isAndroidApp } from "@/lib/native-bridge";

const DISMISS_KEY = "puthisab:get-app-dismissed";
const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;

function shouldOffer(): boolean {
  if (!/Android/i.test(navigator.userAgent) || isAndroidApp()) return false;
  if (window.matchMedia("(display-mode: standalone)").matches) return false;
  try {
    return Number(localStorage.getItem(DISMISS_KEY) ?? 0) < Date.now();
  } catch {
    return true;
  }
}

/** Android phones in a browser: a small nudge towards the app, once a build exists. */
export function GetAppBanner() {
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    if (!shouldOffer()) return;
    const controller = new AbortController();
    fetch("/api/app/latest", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { release: unknown } | null) => {
        if (json?.release) setShow(true);
      })
      .catch(() => {
        // No banner if we can't tell whether there's an app to get
      });
    return () => controller.abort();
  }, []);

  if (!show) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_MS));
    } catch {
      // Private mode: it comes back next visit
    }
    setShow(false);
  }

  return (
    <div className="mb-5 flex items-center gap-3 rounded-xl border border-border bg-card py-2 pl-3.5 pr-1.5 shadow-sm">
      <Smartphone className="h-5 w-5 shrink-0 text-sign" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-semibold">
        Put Hisab is faster as an app
      </p>
      <Link
        href="/download"
        className="flex h-10 shrink-0 items-center rounded-lg bg-primary px-3.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Get the app
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide this for a month"
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
