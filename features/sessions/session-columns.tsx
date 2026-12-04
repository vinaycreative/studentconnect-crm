import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { AcademicSession } from "@/lib/data/sessions"
import { formatDate } from "@/lib/format"

export const sessionColumns: Column<AcademicSession>[] = [
  { key: "name", header: "Session", cell: (s) => <span className="font-medium">{s.name}</span> },
  { key: "startDate", header: "Starts", cell: (s) => formatDate(s.startDate) },
  { key: "endDate", header: "Ends", cell: (s) => formatDate(s.endDate) },
  { key: "batches", header: "Batches", cell: (s) => s.batches, className: "text-right" },
  { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
]
