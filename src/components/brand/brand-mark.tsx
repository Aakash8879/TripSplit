import { cn } from "@/lib/utils";

/** A roadside milestone with a rupee sign. */
export function MilestoneIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 24"
      className={cn("h-7 w-auto shrink-0", className)}
      aria-hidden="true"
    >
      <path d="M1 24V10a9 9 0 0 1 18 0v14z" fill="#fff" />
      <path d="M1 11v-1a9 9 0 0 1 18 0v1z" fill="var(--primary)" />
      <path
        d="M6.5 13.8h7M6.5 16.3h7M6.5 13.8h1.9a2.5 2.5 0 0 1 0 5H6.5l4.7 3.4"
        fill="none"
        stroke="var(--road)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <MilestoneIcon />
      <span className="text-lg font-extrabold tracking-tight">Put Hisab</span>
    </span>
  );
}
