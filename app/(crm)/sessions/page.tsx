import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { sessionColumns } from "@/features/sessions/session-columns"
import { getSessions } from "@/lib/data/sessions"

export const metadata = { title: "Sessions" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function SessionsPage() {
  const sessions = await getSessions()

  return (
    <>
      <PageHeader
        title="Sessions"
        description="Academic years that batches, fees and results belong to."
        actions={<AddButton label="Add session" permission="academic.sessions.manage" />}
      />
      <SectionCard title="Academic sessions">
        <DataTable columns={sessionColumns} rows={sessions} getRowKey={(s) => s.id} />
      </SectionCard>
    </>
  )
}
