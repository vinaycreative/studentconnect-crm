import { Badge } from "@/components/ui/badge"

import type { TimetableStatus } from "../types"

const TIMETABLE_STATUS_LABELS: Record<TimetableStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
}

export function TimetableStatusBadge({ status, className }: { status: TimetableStatus; className?: string }) {
  return (
    <Badge variant={status === "active" ? "secondary" : "outline"} className={[status === "inactive" ? "text-muted-foreground" : undefined, className].filter(Boolean).join(" ")}>
      {TIMETABLE_STATUS_LABELS[status]}
    </Badge>
  )
}

export function formatTimetableStatus(status: TimetableStatus): string {
  return TIMETABLE_STATUS_LABELS[status]
}
