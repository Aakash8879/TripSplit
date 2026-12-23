"use client";

import type * as React from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useTheme } from "@/components/layout/use-theme";

// Sonner's own coloured text is just under 4.5:1 contrast on light; darken it
const LIGHT_TEXT = {
  "--success-text": "hsl(140 100% 20%)",
  "--error-text": "hsl(360 100% 35%)",
  "--warning-text": "hsl(31 92% 28%)",
  "--info-text": "hsl(210 92% 35%)",
} as React.CSSProperties;

export function Toaster({ ...props }: ToasterProps) {
  const { resolved } = useTheme();
  return (
    <Sonner
      theme={resolved}
      // Keeps clear of the phone navigation, notch/status bar, and save bar
      position="top-center"
      className="mt-[env(safe-area-inset-top)]"
      richColors
      style={resolved === "light" ? LIGHT_TEXT : undefined}
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-border bg-card text-foreground shadow-lg text-sm font-medium",
          description: "text-muted-foreground text-sm",
        },
      }}
      {...props}
    />
  );
}
