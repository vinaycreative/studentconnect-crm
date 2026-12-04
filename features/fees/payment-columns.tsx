import type { Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Payment } from "@/lib/data/payments"
import { formatCurrency, formatDate } from "@/lib/format"

export const paymentColumns: Column<Payment>[] = [
  { key: "receiptNo", header: "Receipt", cell: (p) => <span className="text-muted-foreground">{p.receiptNo}</span> },
  { key: "student", header: "Student", cell: (p) => <span className="font-medium">{p.student}</span> },
  { key: "course", header: "Course", cell: (p) => p.course },
  { key: "mode", header: "Mode", cell: (p) => p.mode },
  { key: "date", header: "Date", cell: (p) => formatDate(p.date) },
  { key: "amount", header: "Amount", cell: (p) => formatCurrency(p.amount), className: "text-right tabular-nums" },
  { key: "status", header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
]
