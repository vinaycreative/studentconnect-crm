import {
  ArchiveIcon,
  CalendarClockIcon,
  CircleCheckIcon,
  UsersIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { batchColumns } from "@/features/batches/batch-columns"
import { getBatches, type BatchStatus } from "@/lib/data/batches"

export const metadata = { title: "Batches" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function BatchesPage() {
  const batches = await getBatches()
  const countBy = (status: BatchStatus) =>
    batches.filter((b) => b.status === status).length

  return (
    <>
      <PageHeader
        title="Batches"
        description="Groups of students studying a course together."
        actions={<AddButton label="Create batch" permission="academic.batches.manage" />}
      />
      <StatGrid
        stats={[
          { label: "Total batches", value: batches.length, icon: UsersIcon },
          { label: "Active", value: countBy("Active"), icon: CircleCheckIcon },
          { label: "Upcoming", value: countBy("Upcoming"), icon: CalendarClockIcon },
          { label: "Completed", value: countBy("Completed"), icon: ArchiveIcon },
        ]}
      />
      <SectionCard title="All batches">
        <DataTable columns={batchColumns} rows={batches} getRowKey={(b) => b.id} />
      </SectionCard>
    </>
  )
}
