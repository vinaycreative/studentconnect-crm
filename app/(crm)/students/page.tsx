import {
  CircleAlertIcon,
  GraduationCapIcon,
  MapPinIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { studentColumns } from "@/features/students/student-columns"
import { getStudents } from "@/lib/data/students"

export const metadata = { title: "Students" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function StudentsPage() {
  const students = await getStudents()
  const overdue = students.filter((s) => s.feeStatus === "Overdue").length
  const branches = new Set(students.map((s) => s.branch)).size

  return (
    <>
      <PageHeader
        title="Students"
        description="Admissions, enrolments and student records."
        actions={<AddButton label="Add student" ownerOnly />}
      />
      <StatGrid
        stats={[
          { label: "Total students", value: students.length, icon: GraduationCapIcon },
          { label: "Branches", value: branches, icon: MapPinIcon },
          { label: "Fees overdue", value: overdue, icon: CircleAlertIcon },
        ]}
      />
      <SectionCard title="All students">
        <DataTable columns={studentColumns} rows={students} getRowKey={(s) => s.id} />
      </SectionCard>
    </>
  )
}
