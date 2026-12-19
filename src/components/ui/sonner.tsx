"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      // Keeps clear of the phone navigation, notch/status bar, and save bar
      position="top-center"
      className="mt-[env(safe-area-inset-top)]"
      richColors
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
