import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Batch } from "@/lib/data/batches"

export const batchColumns: Column<Batch>[] = [
  { key: "name", header: "Batch name", cell: (b) => <span className="font-medium">{b.name}</span> },
  { key: "course", header: "Course", cell: (b) => b.course },
  { key: "branch", header: "Branch", cell: (b) => b.branch },
  { key: "professor", header: "Professor", cell: (b) => b.professor },
  { key: "timing", header: "Timing", cell: (b) => b.timing },
  { key: "students", header: "Students", cell: (b) => b.students, className: "text-right" },
  { key: "status", header: "Status", cell: (b) => <StatusBadge status={b.status} /> },
]
