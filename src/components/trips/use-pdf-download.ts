import * as React from "react";
import { toast } from "sonner";
import { blobToBase64, getAndroidFiles } from "@/lib/native-bridge";

const GENERIC_ERROR = "Could not create the PDF. Please try again.";

/** Downloads trip PDFs, one at a time. `pending` is the key of the running one. */
export function usePdfDownload() {
  const [pending, setPending] = React.useState<string | null>(null);

  /** Give `between` for the statement between two of the trip's people. */
  async function download(
    key: string,
    tripId: string,
    between?: { a: string; b: string },
  ): Promise<void> {
    if (pending) return;
    setPending(key);
    try {
      const query = new URLSearchParams({
        ...between,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      const res = await fetch(`/api/trips/${tripId}/pdf?${query}`);
      if (!res.ok) {
        toast.error(
          res.status === 401
            ? "You are signed out. Sign in and try again."
            : GENERIC_ERROR,
        );
        return;
      }
      const fileName = /filename\*=UTF-8''([^;]+)/.exec(
        res.headers.get("Content-Disposition") ?? "",
      )?.[1];
      const blob = await res.blob();
      const name = fileName ? decodeURIComponent(fileName) : "hisab.pdf";
      // The Android app's WebView ignores web downloads, so the app saves it
      const android = getAndroidFiles();
      if (android) {
        if (!android.savePdf(await blobToBase64(blob), name)) {
          toast.error(GENERIC_ERROR);
        }
        return;
      }
      saveFile(blob, name);
      toast.success("PDF downloaded");
    } catch {
      toast.error("No connection. Check your internet and try again.");
    } finally {
      setPending(null);
    }
  }

  return { pending, download };
}

function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Some phones only start reading the file after a moment
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
