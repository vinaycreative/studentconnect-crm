import { cn } from "@/lib/utils"

/**
 * Quiet line-art study scene for the registration side panel: a stack of
 * books with a graduation cap, an open notebook and a pencil. Strokes use
 * the foreground colour at low opacity with a single brand accent (the
 * tassel), so it works in light and dark mode without drawing focus.
 */
export function StudyIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 180"
      fill="none"
      aria-hidden
      className={cn("text-foreground", className)}
    >
      {/* Ground line */}
      <path
        d="M16 164h288"
        stroke="currentColor"
        strokeOpacity={0.16}
        strokeLinecap="round"
      />

      {/* Book stack */}
      <g strokeLinejoin="round" strokeLinecap="round">
        {/* Bottom book */}
        <rect
          x="40"
          y="138"
          width="128"
          height="26"
          rx="4"
          className="fill-muted"
          stroke="currentColor"
          strokeOpacity={0.38}
        />
        <path d="M54 138v26" stroke="currentColor" strokeOpacity={0.24} />
        <path
          d="M150 146h10M150 156h10"
          stroke="currentColor"
          strokeOpacity={0.24}
        />

        {/* Middle book (slightly offset) */}
        <rect
          x="52"
          y="114"
          width="112"
          height="24"
          rx="4"
          className="fill-background"
          stroke="currentColor"
          strokeOpacity={0.38}
        />
        <path d="M66 114v24" stroke="currentColor" strokeOpacity={0.24} />
        <path d="M78 126h52" stroke="currentColor" strokeOpacity={0.2} />

        {/* Top book */}
        <rect
          x="44"
          y="92"
          width="120"
          height="22"
          rx="4"
          className="fill-muted"
          stroke="currentColor"
          strokeOpacity={0.38}
        />
        <path d="M58 92v22" stroke="currentColor" strokeOpacity={0.24} />
      </g>

      {/* Graduation cap on the stack */}
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M80 80c0 8 12 12 24 12s24-4 24-12v-10H80v10Z"
          className="fill-background"
          stroke="currentColor"
          strokeOpacity={0.4}
        />
        <path
          d="M60 62l44-18 44 18-44 18-44-18Z"
          className="fill-background"
          stroke="currentColor"
          strokeOpacity={0.45}
        />
        {/* Tassel: the only brand-coloured detail */}
        <path
          d="M104 62l30 8v16"
          className="stroke-brand"
          strokeOpacity={0.7}
          strokeWidth={1.5}
        />
        <circle cx="134" cy="89" r="3" className="fill-brand" fillOpacity={0.85} />
        <circle cx="104" cy="62" r="2.5" className="fill-brand" fillOpacity={0.9} />
      </g>

      {/* Open notebook */}
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M196 160l-8-56 46 6 46-6-8 56-38 4-38-4Z"
          className="fill-background"
          stroke="currentColor"
          strokeOpacity={0.38}
        />
        <path d="M234 110v54" stroke="currentColor" strokeOpacity={0.26} />
        <path
          d="M198 122l28 3M200 134l27 3M202 146l25 3M242 125l28-3M241 137l27-3M241 149l25-3"
          stroke="currentColor"
          strokeOpacity={0.16}
        />
      </g>

      {/* Pencil resting on the notebook */}
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M226 92l58-28 5 10-58 28-5-10Z"
          className="fill-muted"
          stroke="currentColor"
          strokeOpacity={0.4}
        />
        <path
          d="M226 92l-10 13 15-3"
          className="fill-background"
          stroke="currentColor"
          strokeOpacity={0.4}
        />
        <path d="M276 68l5 10" stroke="currentColor" strokeOpacity={0.28} />
      </g>

      {/* A few soft sparkles */}
      <g stroke="currentColor" strokeOpacity={0.24} strokeLinecap="round">
        <path d="M200 40v10M195 45h10" />
        <path d="M262 30v6M259 33h6" />
        <path d="M30 70v6M27 73h6" />
      </g>
    </svg>
  )
}
