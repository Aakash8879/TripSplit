/**
 * Helpers for the Android app (Capacitor). MainActivity adds `PutHisabFiles`
 * to the page; in a normal browser, or an older app build, it is missing and
 * callers fall back to the web behaviour.
 */

interface AndroidFilesBridge {
  /** Saves to Downloads (Android 10+) and opens the PDF. False on failure. */
  savePdf(base64: string, fileName: string): boolean;
  /** Opens the Android share sheet with plain text. */
  shareText(text: string): boolean;
}

export function getAndroidFiles(): AndroidFilesBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = (
    window as Window & { PutHisabFiles?: Partial<AndroidFilesBridge> }
  ).PutHisabFiles;
  if (
    bridge &&
    typeof bridge.savePdf === "function" &&
    typeof bridge.shareText === "function"
  ) {
    return bridge as AndroidFilesBridge;
  }
  return null;
}

/** The file as base64 without the `data:...;base64,` prefix. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Closes the topmost open sheet or dialog, the same way the Escape key does.
 * Returns false when nothing is open, so the back button can go back a page.
 */
export function closeTopDialog(): boolean {
  const open = document.querySelectorAll<HTMLElement>(
    '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
  );
  if (open.length === 0) return false;
  const target =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : open[open.length - 1];
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
  return true;
}

interface AndroidAppBridge {
  getVersionCode(): number;
  getVersionName(): string;
  /** "downloading" | "permission" | "invalid" | "failed" */
  installUpdate(url: string): string;
}

/** True inside the Android app, including old builds without the update bridge. */
export function isAndroidApp(): boolean {
  return typeof window !== "undefined" && "PutHisabNotify" in window;
}

export function getAndroidApp(): AndroidAppBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = (
    window as Window & { PutHisabApp?: Partial<AndroidAppBridge> }
  ).PutHisabApp;
  if (
    bridge &&
    typeof bridge.getVersionCode === "function" &&
    typeof bridge.getVersionName === "function" &&
    typeof bridge.installUpdate === "function"
  ) {
    return bridge as AndroidAppBridge;
  }
  return null;
}
