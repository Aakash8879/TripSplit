"use client";

import * as React from "react";
import { Check, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getAndroidFiles } from "@/lib/native-bridge";

/** Shares the download page: app share sheet, phone share sheet, or copy. */
export function ShareAppLink({
  url,
  variant = "outline",
  className,
}: {
  /** Defaults to this site's /download page. */
  url?: string;
  variant?: "outline" | "ghost";
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  async function share() {
    const link = url ?? `${window.location.origin}/download`;
    const text = `Split trip expenses with Put Hisab. Get the app: ${link}`;
    const android = getAndroidFiles();
    if (android) {
      android.shareText(text);
      return;
    }
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "Put Hisab", text, url: link });
      } catch {
        // Closing the share sheet also lands here
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(`Copy this link: ${link}`);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className={className}
      onClick={() => void share()}
    >
      {copied ? (
        <Check className="h-5 w-5" aria-hidden="true" />
      ) : (
        <Share2 className="h-5 w-5" aria-hidden="true" />
      )}
      {copied ? "Link copied" : "Share the app"}
    </Button>
  );
}
