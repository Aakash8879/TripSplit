import * as React from "react";
import { cn } from "@/lib/utils";
import { MilestoneIcon } from "@/components/brand/brand-mark";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card text-center",
        className,
      )}
    >
      <div className="px-6 pb-8 pt-10">
        <h3 className="text-xl font-bold">{title}</h3>
        <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
      {/* An open road with the first milestone still to reach */}
      <div aria-hidden="true">
        <MilestoneIcon className="mx-auto h-12 drop-shadow-[0_0_1px_var(--road)]" />
        <div className="flex h-9 items-center bg-road px-4">
          <div className="lane-x h-1 w-full text-white/80" />
        </div>
      </div>
    </div>
  );
}
