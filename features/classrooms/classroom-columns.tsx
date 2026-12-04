import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Classroom } from "@/lib/data/classrooms"

export const classroomColumns: Column<Classroom>[] = [
  { key: "name", header: "Classroom", cell: (r) => <span className="font-medium">{r.name}</span> },
  { key: "branch", header: "Branch", cell: (r) => r.branch },
  { key: "capacity", header: "Capacity", cell: (r) => r.capacity, className: "text-right" },
  { key: "facilities", header: "Facilities", cell: (r) => r.facilities },
  { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
]
