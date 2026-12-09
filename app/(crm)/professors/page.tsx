import {
  CircleCheckIcon,
  PlaneIcon,
  UserRoundIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { professorColumns } from "@/features/professors/professor-columns"
import { getProfessors } from "@/lib/data/professors"

export const metadata = { title: "Professors" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function ProfessorsPage() {
  const professors = await getProfessors()
  const onLeave = professors.filter((p) => p.status === "On leave").length

  return (
    <>
      <PageHeader
        title="Professors"
        description="Teaching staff, their subjects and assigned batches."
        actions={<AddButton label="Add professor" permission="professors.manage" />}
      />
      <StatGrid
        stats={[
          { label: "Professors", value: professors.length, icon: UserRoundIcon },
          { label: "Active", value: professors.length - onLeave, icon: CircleCheckIcon },
          { label: "On leave", value: onLeave, icon: PlaneIcon },
        ]}
      />
      <SectionCard title="All professors">
        <DataTable columns={professorColumns} rows={professors} getRowKey={(p) => p.id} />
      </SectionCard>
    </>
  )
}
