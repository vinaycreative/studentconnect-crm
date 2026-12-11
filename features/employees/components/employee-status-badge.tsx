import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type {
  EmployeeStatus,
  EmploymentType,
  LinkedProfessorSummary,
} from "../types"

const employeeStatusConfig: Record<
  EmployeeStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  },
  inactive: {
    label: "Inactive",
    className: "bg-muted text-muted-foreground",
  },
  terminated: {
    label: "Terminated",
    className:
      "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  },
  archived: {
    label: "Archived",
    className: "bg-muted text-muted-foreground",
  },
}

const employmentTypeLabels: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
}

export function formatEmploymentType(type: EmploymentType): string {
  return employmentTypeLabels[type]
}

export function formatEmployeeDate(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }
  return value
}

export function formatTeachingExperience(
  months: number | null | undefined,
): string {
  if (months === null || months === undefined) {
    return "—"
  }
  if (months < 12) {
    return `${months} ${months === 1 ? "month" : "months"}`
  }
  const years = Math.floor(months / 12)
  const rem = months % 12
  if (rem === 0) {
    return `${years} ${years === 1 ? "year" : "years"}`
  }
  return `${years}y ${rem}m`
}

export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  const config = employeeStatusConfig[status]
  return (
    <Badge className={cn("font-medium", config.className)}>
      {config.label}
    </Badge>
  )
}

export function EmploymentTypeBadge({ type }: { type: EmploymentType }) {
  return (
    <Badge variant="outline" className="font-medium">
      {formatEmploymentType(type)}
    </Badge>
  )
}

export function ProfessorProfileBadge({
  professor,
}: {
  professor: LinkedProfessorSummary | null
}) {
  if (!professor) {
    return <span className="text-xs text-muted-foreground">—</span>
  }
  return (
    <Badge
      variant={professor.status === "active" ? "secondary" : "outline"}
      className="font-mono text-xs"
    >
      {professor.professor_code}
      {professor.status !== "active" ? ` (${professor.status})` : ""}
    </Badge>
  )
}
