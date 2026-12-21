"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { isUpdateAvailable, type AppRelease } from "@/lib/app-release";
import { haptic } from "@/lib/haptics";
import { getAndroidApp, isAndroidApp } from "@/lib/native-bridge";

const SNOOZE_KEY = "puthisab:update-snooze";
const SNOOZE_MS = 24 * 60 * 60 * 1000;
const RECHECK_MS = 6 * 60 * 60 * 1000;
/** Fire this event (e.g. from the profile page) to check now and always answer. */
export const CHECK_UPDATE_EVENT = "puthisab:check-update";

type Status = "idle" | "downloading" | "permission" | "ready" | "failed";

function snoozed(versionCode: number): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(SNOOZE_KEY) ?? "null") as {
      code?: number;
      until?: number;
    } | null;
    return saved?.code === versionCode && (saved.until ?? 0) > Date.now();
  } catch {
    return false;
  }
}

/**
 * In the Android app: finds a newer build on GitHub Releases and offers it.
 * The web part of the app updates by itself; only the app shell needs this.
 */
export function AppUpdatePrompt() {
  const [release, setRelease] = React.useState<AppRelease | null>(null);
  const [open, setOpen] = React.useState(false);
  const [status, setStatus] = React.useState<Status>("idle");
  const lastCheck = React.useRef(0);

  const check = React.useCallback(async (manual: boolean) => {
    if (!isAndroidApp()) return;
    lastCheck.current = Date.now();
    // Old builds have no version bridge: anything published is newer
    const installed = getAndroidApp()?.getVersionCode() ?? 0;
    try {
      const res = await fetch("/api/app/latest", { cache: "no-store" });
      const json = (await res.json()) as { release: AppRelease | null };
      if (isUpdateAvailable(installed, json.release)) {
        if (manual || !snoozed(json.release.versionCode)) {
          setRelease(json.release);
          setOpen(true);
        }
      } else if (manual) {
        toast.success("You have the latest version");
      }
    } catch {
      if (manual) toast.error("Could not check for updates. Try again later.");
    }
  }, []);

  React.useEffect(() => {
    if (!isAndroidApp()) return;
    const w = window as Window & { __putHisabUpdate?: (s: string) => void };
    w.__putHisabUpdate = (s) => {
      if (s === "ready") {
        haptic("success");
        setStatus("ready");
      } else if (s === "failed") {
        haptic("error");
        setStatus("failed");
      }
    };
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastCheck.current > RECHECK_MS
      ) {
        void check(false);
      }
    };
    const onManual = () => void check(true);
    const first = window.setTimeout(() => void check(false), 1500);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CHECK_UPDATE_EVENT, onManual);
    return () => {
      window.clearTimeout(first);
      delete w.__putHisabUpdate;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CHECK_UPDATE_EVENT, onManual);
    };
  }, [check]);

  if (!release) return null;
  const bridge = getAndroidApp();

  function later() {
    if (release) {
      try {
        localStorage.setItem(
          SNOOZE_KEY,
          JSON.stringify({
            code: release.versionCode,
            until: Date.now() + SNOOZE_MS,
          }),
        );
      } catch {
        // Private mode: it just asks again next time
      }
    }
    setOpen(false);
  }

  function updateNow() {
    if (!bridge || !release) return;
    const result = bridge.installUpdate(release.downloadUrl);
    setStatus(
      result === "downloading" || result === "permission" ? result : "failed",
    );
  }

  const installedName = bridge?.getVersionName();

  return (
    <Dialog
      open={open}
      onClose={later}
      title="New version ready"
      description={`${release.versionName} is out.${
        installedName ? ` You have ${installedName}.` : ""
      }`}
    >
      <div className="space-y-4">
        {release.notes && (
          <p className="max-h-40 overflow-y-auto whitespace-pre-line rounded-xl bg-muted/60 p-3 text-sm">
            {release.notes}
          </p>
        )}

        <p role="status" className="text-sm font-medium empty:hidden">
          {status === "downloading" &&
            "Downloading… The install screen opens when it's done. Tap Update there."}
          {status === "permission" &&
            "Turn on “Allow from this source” for Put Hisab, come back here, and tap Update now again."}
          {status === "ready" &&
            "Downloaded. Tap Update on the install screen."}
          {status === "failed" &&
            "The download didn't work. Try again, or use the direct link below."}
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="lg" onClick={later}>
            Later
          </Button>
          {bridge ? (
            <Button
              size="lg"
              onClick={updateNow}
              loading={status === "downloading"}
            >
              {status !== "downloading" && (
                <Download className="h-5 w-5" aria-hidden="true" />
              )}
              {status === "permission" || status === "failed"
                ? "Try again"
                : "Update now"}
            </Button>
          ) : (
            // Older app builds: the link opens in the browser, which downloads it
            <Button asChild size="lg">
              <a href={release.downloadUrl}>
                <Download className="h-5 w-5" aria-hidden="true" />
                Download update
              </a>
            </Button>
          )}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Or{" "}
          <a
            href={release.downloadUrl}
            className="font-bold text-sign underline underline-offset-4"
          >
            download the APK directly
          </a>
          . Your trips and data stay as they are.
        </p>
      </div>
    </Dialog>
  );
}
