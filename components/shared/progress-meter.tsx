import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const toneClasses = {
  brand: { track: "bg-brand/15", fill: "bg-brand" },
  blue: { track: "bg-chart-2/15", fill: "bg-chart-2" },
  amber: { track: "bg-chart-3/20", fill: "bg-chart-3" },
} as const

export type ProgressMeterProps = {
  label: string
  icon: LucideIcon
  /** 0–100 */
  percent: number
  /** Text on the right, e.g. "₹12.5L of ₹15.9L". */
  detail: string
  tone?: keyof typeof toneClasses
}

/** A labelled, chunky progress bar with a knob at the end. */
export function ProgressMeter({
  label,
  icon: Icon,
  percent,
  detail,
  tone = "brand",
}: ProgressMeterProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  const classes = toneClasses[tone]

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <Icon className="size-4 text-muted-foreground" />
          {label}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">{detail}</span>
      </div>
      <div
        className={cn("h-6 overflow-hidden rounded-md", classes.track)}
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("flex h-full items-center justify-end rounded-md pr-1.5", classes.fill)}
          style={{ width: `${clamped}%` }}
        >
          <span className="size-2.5 rounded-full bg-white shadow-sm" />
        </div>
      </div>
    </div>
  )
}
