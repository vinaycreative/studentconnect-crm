import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Student } from "@/lib/data/students"

export const studentColumns: Column<Student>[] = [
  { key: "rollNo", header: "Roll no.", cell: (s) => <span className="text-muted-foreground">{s.rollNo}</span> },
  { key: "name", header: "Name", cell: (s) => <span className="font-medium">{s.name}</span> },
  { key: "course", header: "Course", cell: (s) => s.course },
  { key: "batch", header: "Batch", cell: (s) => s.batch },
  { key: "branch", header: "Branch", cell: (s) => s.branch },
  { key: "guardianPhone", header: "Guardian phone", cell: (s) => s.guardianPhone },
  { key: "feeStatus", header: "Fees", cell: (s) => <StatusBadge status={s.feeStatus} /> },
]
