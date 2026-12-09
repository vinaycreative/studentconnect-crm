import { BranchManagementView } from "@/features/branches"

export const metadata = { title: "Branches" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function BranchesPage() {
  return <BranchManagementView />
}
