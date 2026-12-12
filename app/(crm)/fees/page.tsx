import { FeeCollectionsView } from "@/features/fees/components/fee-collections-view"
import { PendingPaymentsSection, ReceiptHistorySection } from "@/features/fees/components/collection-history-sections"
import { FinancialCorrectionsSection } from "@/features/fees/components/financial-corrections-section"
import { ExpenseManagementSection } from "@/features/fees/components/expense-management-section"

export const metadata = { title: "Fees & Finance" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function FeesPage() { return <><FeeCollectionsView /><PendingPaymentsSection /><ReceiptHistorySection /><FinancialCorrectionsSection /><ExpenseManagementSection /></> }
