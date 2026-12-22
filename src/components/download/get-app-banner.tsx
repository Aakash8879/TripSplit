"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isAndroidApp } from "@/lib/native-bridge";

const DISMISS_KEY = "puthisab:get-app-banner-hidden-v2";
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000;

const subscribeNever = () => () => {};

function getBrowserOutsideAppSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  if (isAndroidApp()) return false;
  if (window.matchMedia?.("(display-mode: standalone)").matches) return false;
  return true;
}

/** True when viewed in any normal web browser (hidden inside the Android APK or installed PWA). */
export function useShowBrowserAppDownload(): boolean {
  return React.useSyncExternalStore(
    subscribeNever,
    getBrowserOutsideAppSnapshot,
    () => false,
  );
}

/** Top banner shown inside normal web browsers (dismissible). */
export function GetAppBanner() {
  const showInBrowser = useShowBrowserAppDownload();
  const [dismissed, setDismissed] = React.useState(false);
  const [releaseVersion, setReleaseVersion] = React.useState<string | null>(
    null,
  );

  React.useEffect(() => {
    if (!showInBrowser) return;
    let timerId: number | undefined;
    try {
      const hiddenUntil = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      if (hiddenUntil > Date.now()) {
        timerId = window.setTimeout(() => setDismissed(true), 0);
        return () => {
          if (timerId) window.clearTimeout(timerId);
        };
      }
    } catch {
      // ignore storage failure
    }

    const controller = new AbortController();
    fetch("/api/app/latest", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { release?: { versionName?: string } | null } | null) => {
        if (json?.release?.versionName) {
          setReleaseVersion(json.release.versionName);
        }
      })
      .catch(() => {
        // Fallback copy still works without release metadata
      });
    return () => controller.abort();
  }, [showInBrowser]);

  if (!showInBrowser || dismissed) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_MS));
    } catch {
      // Private mode
    }
    setDismissed(true);
  }

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-card py-2 pl-3.5 pr-1.5 shadow-xs">
      <Smartphone className="h-5 w-5 shrink-0 text-sign" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug">
          Get the Put Hisab mobile app
        </p>
        <p className="text-xs text-muted-foreground">
          {releaseVersion
            ? `Android APK (${releaseVersion}) & iPhone install ready`
            : "Install on Android or iPhone for instant trip logging & alerts"}
        </p>
      </div>
      <Link
        href="/download"
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Download app
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide download banner"
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Compact header button shown on mobile browsers (never inside the APK). */
export function MobileBrowserDownloadButton() {
  const show = useShowBrowserAppDownload();
  if (!show) return null;
  return (
    <Link
      href="/download"
      className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 text-xs font-extrabold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      Get app
    </Link>
  );
}

/** Desktop sidebar link button shown in browsers. */
export function SidebarDownloadButton() {
  const show = useShowBrowserAppDownload();
  if (!show) return null;
  return (
    <div className="px-4 pb-2">
      <Link
        href="/download"
        className="flex h-11 items-center gap-2.5 rounded-xl border border-white/15 bg-white/8 px-3.5 text-sm font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Download className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">Download mobile app</span>
      </Link>
    </div>
  );
}

/** Auth-page footer card for sign-in and register pages in browsers. */
export function AuthDownloadAppLink() {
  const show = useShowBrowserAppDownload();
  if (!show) return null;
  return (
    <div className="mt-7 border-t border-border pt-5">
      <Button asChild variant="outline" size="lg" className="w-full">
        <Link href="/download">
          <Download className="h-4 w-4 text-sign" aria-hidden="true" />
          Download mobile app
        </Link>
      </Button>
    </div>
  );
}

/** Compact Download mobile app button for page headers in browsers. */
export function HeaderDownloadAppButton({
  className,
}: {
  className?: string;
}) {
  const show = useShowBrowserAppDownload();
  if (!show) return null;
  return (
    <Button asChild variant="outline" size="lg" className={className}>
      <Link href="/download">
        <Download className="h-4 w-4 text-sign" aria-hidden="true" />
        Download app
      </Link>
    </Button>
  );
}
