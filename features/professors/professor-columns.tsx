import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Professor } from "@/lib/data/professors"

export const professorColumns: Column<Professor>[] = [
  { key: "name", header: "Name", cell: (p) => <span className="font-medium">{p.name}</span> },
  { key: "subjects", header: "Subjects", cell: (p) => p.subjects.join(", ") },
  { key: "branch", header: "Branch", cell: (p) => p.branch },
  { key: "phone", header: "Phone", cell: (p) => p.phone },
  { key: "batches", header: "Batches", cell: (p) => p.batches, className: "text-right" },
  { key: "status", header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
]
