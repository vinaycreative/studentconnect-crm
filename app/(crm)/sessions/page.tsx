import { AcademicSessionManagementView } from "@/features/sessions"

export const metadata = { title: "Sessions" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function SessionsPage() {
  return <AcademicSessionManagementView />
}
