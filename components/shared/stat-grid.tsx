import type { LucideIcon } from "lucide-react"

import { Card } from "@/components/ui/card"
import type { Trend } from "@/lib/trend"
import { cn } from "@/lib/utils"

import { Sparkline } from "./sparkline"
import { TrendChip } from "./trend-chip"

export type Stat = {
  label: string
  value: string | number
  icon: LucideIcon
  hint?: string
  trend?: Trend
}

export function StatCard({ label, value, icon: Icon, hint, trend }: Stat) {
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <p className="text-sm font-medium">{label}</p>
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="flex items-end justify-between gap-3 px-4 py-3.5">
        <div className="min-w-0 space-y-1.5">
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          {trend ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <TrendChip percent={trend.percent} />
              {trend.label}
            </div>
          ) : (
            hint && <p className="text-xs text-muted-foreground">{hint}</p>
          )}
        </div>
        {trend && (
          <Sparkline
            values={trend.series}
            className={cn(trend.percent >= 0 ? "text-brand" : "text-destructive")}
          />
        )}
      </div>
    </Card>
  )
}

export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <StatCard key={stat.label} {...stat} />
      ))}
    </div>
  )
}
