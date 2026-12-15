import * as React from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 max-w-prose text-base text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
