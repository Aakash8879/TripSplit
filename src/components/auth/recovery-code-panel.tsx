"use client";

import * as React from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shows a new recovery code once, and asks the user to confirm they saved it. */
export function RecoveryCodePanel({
  code,
  username,
  continueLabel,
  onContinue,
}: {
  code: string;
  username: string;
  continueLabel: string;
  onContinue: () => void;
}) {
  const [saved, setSaved] = React.useState(false);
  const [copyState, setCopyState] = React.useState<
    "idle" | "copied" | "failed"
  >("idle");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  function handleDownload() {
    const text = [
      "Put Hisab recovery code",
      "",
      `Username: ${username}`,
      `Recovery code: ${code}`,
      "",
      "Use this code on the Forgot password page. It works once.",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "put-hisab-recovery-code.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-muted/60 p-4 text-center">
        <p className="select-all whitespace-nowrap font-mono text-lg font-semibold text-foreground">
          {code}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={handleCopy}>
            {copyState === "copied" ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copyState === "copied" ? "Copied" : "Copy"}
          </Button>
          <Button variant="outline" onClick={handleDownload}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download
          </Button>
        </div>
        <p
          role="status"
          className="text-xs text-muted-foreground not-empty:mt-3"
        >
          {copyState === "failed"
            ? "Couldn't copy. Select the code and copy it yourself."
            : null}
        </p>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground">
        <input
          type="checkbox"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-sign"
        />
        I&apos;ve saved this code somewhere safe
      </label>

      <Button
        className="w-full"
        size="lg"
        disabled={!saved}
        onClick={onContinue}
      >
        {continueLabel}
      </Button>
    </div>
  );
}
