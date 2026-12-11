import { BatchManagementView } from "@/features/batches"

export const metadata = { title: "Batches" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function BatchesPage() {
  return <BatchManagementView />
}
