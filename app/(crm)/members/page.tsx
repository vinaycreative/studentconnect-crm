import { MemberManagementView } from "@/features/members"

export const metadata = { title: "Members & Invitations" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function MembersPage() {
  return <MemberManagementView />
}
