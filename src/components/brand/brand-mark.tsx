import { cn } from "@/lib/utils";

/** A roadside milestone with a thick optical rupee sign. */
export function MilestoneIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 28"
      className={cn("h-7 w-auto shrink-0", className)}
      aria-hidden="true"
    >
      <path d="M1.5 28V12a10.5 10.5 0 0 1 21 0v16z" fill="#FFFFFF" />
      <path d="M1.5 13V12a10.5 10.5 0 0 1 21 0v1z" fill="var(--primary)" />
      <path d="M1.5 26h21v2h-21z" fill="#18201C" fillOpacity="0.12" />
      <path
        d="M7.5 15.6h9M7.5 18.6h9M7.5 15.6h2.9a2.8 2.8 0 0 1 0 5.6H7.5l6 4.2"
        fill="none"
        stroke="var(--road)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** NHAI highway gantry badge + Put Hisab wordmark. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-white/90 bg-sign shadow-xs"
      >
        <MilestoneIcon className="h-[1.35rem]" />
      </span>
      <span className="text-lg font-extrabold tracking-tight">Put Hisab</span>
    </span>
  );
}
