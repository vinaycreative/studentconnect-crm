import { EnquiryManagementView } from "@/features/enquiries"

export const metadata = { title: "Enquiries" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function EnquiriesPage() {
  return <EnquiryManagementView />
}
