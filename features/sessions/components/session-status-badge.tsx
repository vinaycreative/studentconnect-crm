import { StatusBadge } from "@/components/shared/status-badge"
import { formatDate } from "@/lib/format"

import type { AcademicSessionStatus } from "../types"

const SESSION_STATUS_LABELS: Record<AcademicSessionStatus, string> = {
  upcoming: "Upcoming",
  active: "Active",
  completed: "Completed",
  archived: "Archived",
}

const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function formatAcademicSessionStatus(
  status: AcademicSessionStatus
): string {
  return SESSION_STATUS_LABELS[status]
}

export function formatAcademicSessionDate(isoDate: string): string {
  if (!isoDate) {
    return "—"
  }
  const parsed = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return formatDate(isoDate)
}

export function formatAcademicSessionTimestamp(timestamp: string): string {
  if (!timestamp) {
    return "—"
  }
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return timestamp
  }
  return timestampFormatter.format(parsed)
}

export function AcademicSessionStatusBadge({
  status,
}: {
  status: AcademicSessionStatus
}) {
  return <StatusBadge status={formatAcademicSessionStatus(status)} />
}
