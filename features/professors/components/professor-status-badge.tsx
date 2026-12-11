import { Badge } from "@/components/ui/badge"
import {
  EmployeeStatusBadge,
  formatTeachingExperience,
} from "@/features/employees"
import { cn } from "@/lib/utils"

import type { LinkedEmployeeSummary, ProfessorStatus } from "../types"

const professorStatusConfig: Record<
  ProfessorStatus,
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
  archived: {
    label: "Archived",
    className: "bg-muted text-muted-foreground",
  },
}

export function ProfessorStatusBadge({ status }: { status: ProfessorStatus }) {
  const config = professorStatusConfig[status]
  return (
    <Badge className={cn("font-medium", config.className)}>
      {config.label}
    </Badge>
  )
}

export function LinkedEmployeeBadge({
  employee,
}: {
  employee: LinkedEmployeeSummary | null
}) {
  if (!employee) {
    return (
      <Badge variant="outline" className="text-xs text-muted-foreground">
        External professor
      </Badge>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="secondary" className="font-mono text-xs">
        {employee.employee_code}
      </Badge>
      <EmployeeStatusBadge status={employee.status} />
    </div>
  )
}

export function formatProfessorExperienceDisplay(
  months: number | null | undefined,
): string {
  if (months === null || months === undefined) {
    return "—"
  }
  if (months === 0) {
    return "0 months"
  }
  if (months < 12) {
    return formatTeachingExperience(months)
  }
  return `${months} months (${formatTeachingExperience(months)})`
}
