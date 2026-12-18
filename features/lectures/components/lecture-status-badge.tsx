import { Badge } from "@/components/ui/badge"
import type { LectureStatus } from "../schema"

const labels: Record<LectureStatus, string> = { scheduled: "Scheduled", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled" }

export function LectureStatusBadge({ status }: { status: LectureStatus }) {
  const style = status === "completed" ? "border-emerald-600/30 text-emerald-700 dark:text-emerald-400" : status === "in_progress" ? "border-sky-600/30 text-sky-700 dark:text-sky-400" : status === "cancelled" ? "border-destructive/30 text-destructive" : ""
  return <Badge variant="outline" className={style}>{labels[status]}</Badge>
}
