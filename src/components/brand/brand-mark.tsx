import { cn } from "@/lib/utils";

/** A roadside milestone with a thick optical rupee sign (used along timelines & badges). */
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

/** Unique Split-Lane NHAI Highway Gantry Sign + Milestone emblem matching the mobile icon. */
export function PutHisabEmblem({
  className,
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("h-8 w-8 shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="phGantryGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#06825B" />
          <stop offset="55%" stopColor="#046A4A" />
          <stop offset="100%" stopColor="#035038" />
        </linearGradient>
        <clipPath id="phInnerSign">
          <rect x="5" y="5" width="54" height="54" rx="10" />
        </clipPath>
      </defs>

      <rect width="64" height="64" rx="15" fill="url(#phGantryGrad)" />

      {/* Split-lane road horizon */}
      <g clipPath="url(#phInnerSign)">
        <path d="M5 47.5h54V59H5z" fill="#1B2320" />
        <path d="M12 59l12-11.5h16L52 59z" fill="#242D2A" />
        <rect x="30.8" y="49.5" width="2.4" height="3.2" rx="1" fill="#FFC629" />
        <rect x="30.8" y="54.2" width="2.4" height="3.6" rx="1" fill="#FFC629" />
        {animated && (
          <rect
            x="-32"
            y="0"
            width="22"
            height="64"
            fill="rgba(255,255,255,0.2)"
            transform="skewX(-18)"
            className="animate-gantry-sheen"
          />
        )}
      </g>

      {/* Reflective white gantry border + corner bolts */}
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="10"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeOpacity="0.96"
        pathLength={animated ? 100 : undefined}
        className={animated ? "animate-border-trace" : undefined}
      />
      <circle cx="10.2" cy="10.2" r="1.1" fill="#FFFFFF" fillOpacity="0.72" />
      <circle cx="53.8" cy="10.2" r="1.1" fill="#FFFFFF" fillOpacity="0.72" />

      {/* Milestone rising into frame */}
      <g className={animated ? "animate-milestone-rise" : undefined}>
        <path
          d="M19 49V26.8a13 13 0 0 1 26 0V49z"
          fill="#023626"
          fillOpacity="0.45"
          transform="translate(0 1.4)"
        />
        <path d="M19 48.5V26a13 13 0 0 1 26 0v22.5z" fill="#FFFFFF" />
        <path d="M19 27.5V26a13 13 0 0 1 26 0v1.5z" fill="#FFC629" />
        <path
          d="M22.2 22.8a11 11 0 0 1 19.6 0"
          fill="none"
          stroke="#FFE380"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path d="M19 46.2h26v2.3H19z" fill="#18201C" fillOpacity="0.1" />

        {/* Rupee glyph draws stroke-by-stroke when animated */}
        <path
          d="M26 31.2h12"
          fill="none"
          stroke="#18201C"
          strokeWidth="2.75"
          strokeLinecap="round"
          pathLength={animated ? 100 : undefined}
          className={animated ? "animate-rupee-bar-1" : undefined}
        />
        <path
          d="M26 35h12"
          fill="none"
          stroke="#18201C"
          strokeWidth="2.75"
          strokeLinecap="round"
          pathLength={animated ? 100 : undefined}
          className={animated ? "animate-rupee-bar-2" : undefined}
        />
        <path
          d="M26 31.2h3.8a3.8 3.8 0 0 1 0 7.6H26l7.8 5.6"
          fill="none"
          stroke="#18201C"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={animated ? 100 : undefined}
          className={animated ? "animate-rupee-tail" : undefined}
        />
      </g>
    </svg>
  );
}

/** Brand logo mark with subtle interactive motion on hover/tap. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("group flex items-center gap-2.5", className)}>
      <span className="transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
        <PutHisabEmblem className="h-8 w-8 rounded-lg shadow-xs" />
      </span>
      <span className="text-lg font-extrabold tracking-tight">Put Hisab</span>
    </span>
  );
}
