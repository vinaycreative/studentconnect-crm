import { RedesignedStudentManagementView } from "@/features/students/components/student-management-view"

export const metadata = { title: "Students" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function StudentsPage() { return <RedesignedStudentManagementView /> }
