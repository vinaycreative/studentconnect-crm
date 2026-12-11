import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/shared/status-badge"
import { cn } from "@/lib/utils"

import type {
  CourseBranchAvailabilityType,
  CourseDurationUnit,
  CourseStatus,
} from "../types"

const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
}

const COURSE_DURATION_SINGULAR: Record<CourseDurationUnit, string> = {
  days: "day",
  weeks: "week",
  months: "month",
  years: "year",
}

const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function formatCourseStatus(status: CourseStatus): string {
  return COURSE_STATUS_LABELS[status]
}

export function formatCourseDuration(
  durationValue: number | null,
  durationUnit: CourseDurationUnit | null
): string {
  if (durationValue === null || durationUnit === null) {
    return "—"
  }
  const unitLabel =
    durationValue === 1
      ? COURSE_DURATION_SINGULAR[durationUnit]
      : durationUnit
  return `${durationValue} ${unitLabel}`
}

export function formatCourseFee(
  amount: string,
  currencyCode = "INR"
): string {
  const trimmed = amount.trim()
  const numeric = Number(trimmed)
  if (!trimmed || !Number.isFinite(numeric)) {
    return amount
  }

  const fractionalPart = trimmed.split(".")[1]
  const hasNonZeroFraction =
    Boolean(fractionalPart) && Number(fractionalPart) !== 0

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currencyCode || "INR",
      minimumFractionDigits: hasNonZeroFraction ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(numeric)
  } catch {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: hasNonZeroFraction ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(numeric)
  }
}

export function formatCourseTimestamp(timestamp: string): string {
  if (!timestamp) {
    return "—"
  }
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return timestamp
  }
  return timestampFormatter.format(parsed)
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <StatusBadge status={formatCourseStatus(status)} />
}

export function CourseCodeBadge({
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

export function CourseAvailabilityBadge({
  type,
  className,
}: {
  type: CourseBranchAvailabilityType
  className?: string
}) {
  return (
    <Badge
      variant={type === "all" ? "secondary" : "outline"}
      className={cn("text-xs font-medium", className)}
    >
      {type === "all" ? "All branches" : "Selected branches"}
    </Badge>
  )
}
