import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "indigo" | "positive" | "negative" | "warning" | "outline";
}

const badgeVariants: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-slate-100 text-slate-700 border-slate-200/70",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
  positive: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
  negative: "bg-rose-50 text-rose-700 border-rose-200/70",
  warning: "bg-amber-50 text-amber-700 border-amber-200/70",
  outline: "bg-white text-slate-600 border-slate-200",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
