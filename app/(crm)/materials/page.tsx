import { MaterialManagementView } from "@/features/materials"

export const metadata = { title: "Academic materials" }
export const instant = false

export default async function MaterialsPage({ searchParams }: {
  searchParams: Promise<{ branch_id?: string; course_id?: string; batch_id?: string; subject_id?: string }>
}) {
  const filters = await searchParams
  const key = [filters.branch_id, filters.course_id, filters.batch_id, filters.subject_id].join(":")
  return <MaterialManagementView key={key} initialFilters={filters} />
}
