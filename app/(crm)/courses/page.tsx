import {
  BookOpenIcon,
  CircleCheckIcon,
  LibraryIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { courseColumns } from "@/features/courses/course-columns"
import { getCourses } from "@/lib/data/courses"

export const metadata = { title: "Courses & Subjects" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function CoursesPage() {
  const courses = await getCourses()
  const active = courses.filter((c) => c.status === "Active").length
  const subjects = new Set(courses.flatMap((c) => c.subjects)).size

  return (
    <>
      <PageHeader
        title="Courses & Subjects"
        description="Courses, streams and the subjects taught in each."
        actions={<AddButton label="Add course" permission="academic.courses.manage" />}
      />
      <StatGrid
        stats={[
          { label: "Courses", value: courses.length, icon: BookOpenIcon },
          { label: "Active courses", value: active, icon: CircleCheckIcon },
          { label: "Subjects", value: subjects, icon: LibraryIcon },
        ]}
      />
      <SectionCard title="All courses">
        <DataTable columns={courseColumns} rows={courses} getRowKey={(c) => c.id} />
      </SectionCard>
    </>
  )
}
