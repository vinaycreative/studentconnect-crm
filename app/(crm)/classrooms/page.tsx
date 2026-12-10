import { ClassroomManagementView } from "@/features/classrooms"

export const metadata = { title: "Classrooms" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function ClassroomsPage() {
  return <ClassroomManagementView />
}
