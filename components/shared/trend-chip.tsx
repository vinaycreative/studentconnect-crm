import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** A small green (up) or red (down) percentage chip, e.g. "↗ 12%". */
export function TrendChip({ percent }: { percent: number }) {
  const up = percent >= 0
  const Icon = up ? ArrowUpRightIcon : ArrowDownRightIcon

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
        up
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
      )}
    >
      <Icon className="size-3" />
      {Math.abs(percent)}%
    </span>
  )
}
