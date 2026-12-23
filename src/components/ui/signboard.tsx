import * as React from "react";
import { cn } from "@/lib/utils";

/** A green highway sign with its painted white border. */
export function Signboard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        "rounded-2xl bg-sign-surface p-1.5 text-sign-foreground shadow-md",
        className,
      )}
      {...props}
    >
      <div className="h-full rounded-[0.7rem] border-2 border-white/90 p-4 min-[400px]:p-5 sm:p-7">
        {children}
      </div>
    </section>
  );
}

/** One line on the sign: a name on the left, an amount where the distance goes. */
export function SignRow({
  icon,
  label,
  detail,
  value,
}: {
  icon?: React.ReactNode;
  label: React.ReactNode;
  detail?: React.ReactNode;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold leading-tight sm:text-lg">{label}</p>
        {detail && (
          <p className="truncate text-sm leading-snug text-white/80">
            {detail}
          </p>
        )}
      </div>
      <p className="shrink-0 text-lg font-extrabold sm:text-xl tabular-nums">{value}</p>
    </div>
  );
}
