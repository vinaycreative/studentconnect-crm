import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Enquiry } from "@/lib/data/enquiries"
import { formatDate } from "@/lib/format"

export const enquiryColumns: Column<Enquiry>[] = [
  { key: "name", header: "Name", cell: (e) => <span className="font-medium">{e.name}</span> },
  { key: "phone", header: "Phone", cell: (e) => e.phone },
  { key: "course", header: "Interested in", cell: (e) => e.course },
  { key: "source", header: "Source", cell: (e) => e.source },
  { key: "date", header: "Received", cell: (e) => formatDate(e.date) },
  { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
]
