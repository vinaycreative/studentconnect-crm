import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

type Tone = "success" | "warning" | "danger" | "info" | "neutral"

const toneClasses: Record<Tone, string> = {
  success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  danger: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  info: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  neutral: "bg-muted text-muted-foreground",
}

// Add new statuses here so every table colours them the same way.
const toneByStatus: Record<string, Tone> = {
  Active: "success",
  Available: "success",
  Converted: "success",
  Paid: "success",
  Upcoming: "info",
  New: "info",
  "In use": "info",
  Contacted: "warning",
  Partial: "warning",
  Pending: "warning",
  "On leave": "warning",
  Maintenance: "warning",
  Overdue: "danger",
  Lost: "danger",
  Cancelled: "danger",
  Completed: "neutral",
  Inactive: "neutral",
  Archived: "neutral",
}

export function StatusBadge({ status }: { status: string }) {
  const tone = toneByStatus[status] ?? "neutral"
  return <Badge className={cn("font-medium", toneClasses[tone])}>{status}</Badge>
}
