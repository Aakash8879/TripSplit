import * as React from "react";
import { cn } from "@/lib/utils";

/** A trip drawn as a roadside milestone: painted cap, white face. */
export function Milestone({
  cap,
  muted = false,
  className,
  children,
}: {
  cap: React.ReactNode;
  muted?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "milestone-arch relative flex flex-col overflow-hidden rounded-b-xl border border-border bg-card text-center",
        className,
      )}
    >
      <div
        className={cn(
          "flex h-20 items-end justify-center px-6 pb-2.5 text-sm font-bold",
          muted
            ? "bg-secondary text-secondary-foreground"
            : "bg-primary text-primary-foreground",
        )}
      >
        {cap}
      </div>
      {children}
    </div>
  );
}
