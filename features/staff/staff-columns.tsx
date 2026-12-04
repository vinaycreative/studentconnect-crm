import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { StaffMember } from "@/lib/data/staff"

export const staffColumns: Column<StaffMember>[] = [
  { key: "name", header: "Name", cell: (u) => <span className="font-medium">{u.name}</span> },
  { key: "email", header: "Email", cell: (u) => u.email },
  { key: "role", header: "Role", cell: (u) => u.role },
  { key: "branch", header: "Branch", cell: (u) => u.branch },
  { key: "status", header: "Status", cell: (u) => <StatusBadge status={u.status} /> },
]
