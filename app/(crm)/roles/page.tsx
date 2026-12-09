import { RoleManagementView } from "@/features/roles"

export const metadata = { title: "Roles & Permissions" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function RolesPage() {
  return <RoleManagementView />
}
