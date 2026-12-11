import { SubjectManagementView } from "@/features/subjects"

export const metadata = { title: "Subjects" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function SubjectsPage() {
  return <SubjectManagementView />
}
