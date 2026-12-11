import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/shared/status-badge"
import { cn } from "@/lib/utils"

import type { AcademicSubjectStatus } from "../types"

const SUBJECT_STATUS_LABELS: Record<AcademicSubjectStatus, string> = {
  active: "Active",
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

export function formatSubjectStatus(status: AcademicSubjectStatus): string {
  return SUBJECT_STATUS_LABELS[status]
}

export function formatSubjectTimestamp(timestamp: string): string {
  if (!timestamp) {
    return "—"
  }
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return timestamp
  }
  return timestampFormatter.format(parsed)
}

export function SubjectStatusBadge({
  status,
}: {
  status: AcademicSubjectStatus
}) {
  return <StatusBadge status={formatSubjectStatus(status)} />
}

export function SubjectCodeBadge({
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
