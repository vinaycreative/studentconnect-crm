import { ProfessorManagementView } from "@/features/professors"

export const metadata = { title: "Professors" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function ProfessorsPage() {
  return <ProfessorManagementView />
}
