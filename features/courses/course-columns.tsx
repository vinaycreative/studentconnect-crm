import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Course } from "@/lib/data/courses"
import { formatCurrency } from "@/lib/format"

export const courseColumns: Column<Course>[] = [
  { key: "name", header: "Course", cell: (c) => <span className="font-medium">{c.name}</span> },
  { key: "stream", header: "Stream", cell: (c) => c.stream },
  { key: "subjects", header: "Subjects", cell: (c) => c.subjects.join(", ") },
  { key: "duration", header: "Duration", cell: (c) => c.duration },
  { key: "fee", header: "Fee", cell: (c) => formatCurrency(c.fee), className: "text-right tabular-nums" },
  { key: "status", header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
]
