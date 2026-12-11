import { CourseManagementView } from "@/features/courses"

export const metadata = { title: "Courses" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function CoursesPage() {
  return <CourseManagementView />
}
