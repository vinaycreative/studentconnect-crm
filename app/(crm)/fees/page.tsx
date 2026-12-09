import {
  CircleAlertIcon,
  HourglassIcon,
  WalletIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { paymentColumns } from "@/features/fees/payment-columns"
import { getFeeSummary, getPayments } from "@/lib/data/payments"
import { formatCurrency } from "@/lib/format"

export const metadata = { title: "Fees & Finance" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function FeesPage() {
  const [summary, payments] = await Promise.all([getFeeSummary(), getPayments()])

  return (
    <>
      <PageHeader
        title="Fees & Finance"
        description="Fee collection, outstanding balances and receipts."
        actions={<AddButton label="Record payment" ownerOnly />}
      />
      <StatGrid
        stats={[
          { label: "Collected this session", value: formatCurrency(summary.collected), icon: WalletIcon },
          { label: "Outstanding", value: formatCurrency(summary.outstanding), icon: HourglassIcon },
          { label: "Students overdue", value: summary.overdueStudents, icon: CircleAlertIcon },
        ]}
      />
      <SectionCard title="Recent payments">
        <DataTable columns={paymentColumns} rows={payments} getRowKey={(p) => p.id} />
      </SectionCard>
    </>
  )
}
