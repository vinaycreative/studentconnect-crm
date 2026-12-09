import {
  ArmchairIcon,
  CircleCheckIcon,
  DoorOpenIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { classroomColumns } from "@/features/classrooms/classroom-columns"
import { getClassrooms } from "@/lib/data/classrooms"

export const metadata = { title: "Classrooms" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function ClassroomsPage() {
  const classrooms = await getClassrooms()
  const available = classrooms.filter((r) => r.status === "Available").length
  const seats = classrooms.reduce((total, r) => total + r.capacity, 0)

  return (
    <>
      <PageHeader
        title="Classrooms"
        description="Rooms and halls across your branches."
        actions={<AddButton label="Add classroom" permission="academic.classrooms.manage" />}
      />
      <StatGrid
        stats={[
          { label: "Classrooms", value: classrooms.length, icon: DoorOpenIcon },
          { label: "Available now", value: available, icon: CircleCheckIcon },
          { label: "Total seats", value: seats, icon: ArmchairIcon },
        ]}
      />
      <SectionCard title="All classrooms">
        <DataTable columns={classroomColumns} rows={classrooms} getRowKey={(r) => r.id} />
      </SectionCard>
    </>
  )
}
