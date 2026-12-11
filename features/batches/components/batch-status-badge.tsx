import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

import type { AcademicBatchStatus } from "../types"

type AnyBatchRelatedStatus = AcademicBatchStatus | "inactive"

const BATCH_STATUS_LABELS: Record<AnyBatchRelatedStatus, string> = {
  upcoming: "Upcoming",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
  inactive: "Inactive",
  archived: "Archived",
}

const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function formatBatchStatus(status: AnyBatchRelatedStatus): string {
  return BATCH_STATUS_LABELS[status]
}

export function formatBatchDate(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return "—"
  }
  const parsed = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return formatDate(isoDate)
}

export function formatBatchDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined
): string {
  if (startDate && endDate) {
    return `${formatBatchDate(startDate)} – ${formatBatchDate(endDate)}`
  }
  if (startDate) {
    return `Starts ${formatBatchDate(startDate)}`
  }
  if (endDate) {
    return `Ends ${formatBatchDate(endDate)}`
  }
  return "Flexible dates"
}

export function formatBatchTimestamp(timestamp: string): string {
  if (!timestamp) {
    return "—"
  }
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return timestamp
  }
  return timestampFormatter.format(parsed)
}

export function BatchStatusBadge({
  status,
}: {
  status: AnyBatchRelatedStatus
}) {
  return <StatusBadge status={formatBatchStatus(status)} />
}

export function BatchCodeBadge({
  code,
  className,
}: {
  code: string
  className?: string
}) {
  return (
    <Badge
      variant="outline"
      className={cn("font-mono text-xs font-medium", className)}
    >
      {code}
    </Badge>
  )
}
