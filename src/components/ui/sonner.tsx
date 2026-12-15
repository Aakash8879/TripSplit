"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      richColors
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-slate-200 bg-white text-slate-900 shadow-lg text-xs font-medium",
          description: "text-slate-500 text-xs",
        },
      }}
      {...props}
    />
  );
}
