import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-slate-100 text-slate-700 border-slate-200/70",
        indigo: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
        positive: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
        negative: "bg-rose-50 text-rose-700 border-rose-200/70",
        warning: "bg-amber-50 text-amber-700 border-amber-200/70",
        outline: "bg-card text-slate-600 border-border",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
