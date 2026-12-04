import Link from "next/link"

import { DataTable, pickColumns } from "@/components/shared/data-table"
import { SectionCard } from "@/components/shared/section-card"
import { batchColumns } from "@/features/batches/batch-columns"
import type { Batch } from "@/lib/data/batches"

const columns = pickColumns(batchColumns, ["name", "course", "branch", "status"])

type RecentBatchesProps = {
  batches: Batch[]
  className?: string
}

export function RecentBatches({ batches, className }: RecentBatchesProps) {
  return (
    <SectionCard
      className={className}
      title="Recent batches"
      action={
        <Link href="/batches" className="text-sm font-medium text-primary hover:underline">
          View all
        </Link>
      }
    >
      <DataTable columns={columns} rows={batches} getRowKey={(b) => b.id} />
    </SectionCard>
  )
}
