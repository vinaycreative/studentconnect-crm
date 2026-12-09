import { EmployeeManagementView } from "@/features/employees"

export const metadata = { title: "Staff Management" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function StaffPage() {
  return <EmployeeManagementView />
}
