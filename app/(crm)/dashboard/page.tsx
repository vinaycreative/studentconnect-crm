import {
  CalendarCheckIcon,
  GraduationCapIcon,
  MessageSquareTextIcon,
  WalletIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { StatGrid } from "@/components/shared/stat-grid"
import { PerformanceCard } from "@/features/dashboard/performance-card"
import { QuickActions } from "@/features/dashboard/quick-actions"
import { RecentBatches } from "@/features/dashboard/recent-batches"
import { TrialWelcomeModal } from "@/features/dashboard/trial-welcome-modal"
import { getBatches } from "@/lib/data/batches"
import { getDashboardTrends } from "@/lib/data/dashboard"
import { getEnquiries } from "@/lib/data/enquiries"
import { getFeeSummary } from "@/lib/data/payments"
import { getStudents } from "@/lib/data/students"
import { formatCurrency } from "@/lib/format"

export const metadata = { title: "Dashboard" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function DashboardPage() {
  const [students, batches, enquiries, fees, trends] = await Promise.all([
    getStudents(),
    getBatches(),
    getEnquiries(),
    getFeeSummary(),
    getDashboardTrends(),
  ])

  const activeBatches = batches.filter((b) => b.status === "Active")
  const converted = enquiries.filter((e) => e.status === "Converted").length

  return (
    <>
      <TrialWelcomeModal />
      <PageHeader
        title="Welcome back"
        description="Here's what's happening at your institute today."
      />
      <StatGrid
        stats={[
          { label: "Students", value: students.length, icon: GraduationCapIcon, trend: trends.students },
          { label: "Fees collected", value: formatCurrency(fees.collected), icon: WalletIcon, trend: trends.fees },
          { label: "Enquiries", value: enquiries.length, icon: MessageSquareTextIcon, trend: trends.enquiries },
          { label: "Attendance", value: `${trends.attendance.series.at(-1)}%`, icon: CalendarCheckIcon, trend: trends.attendance },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Grid items stretch, so cards in the same row share one height. */}
        <RecentBatches className="lg:col-span-2" batches={activeBatches.slice(0, 5)} />
        <PerformanceCard
          feesCollected={fees.collected}
          feesOutstanding={fees.outstanding}
          enquiriesConverted={converted}
          enquiriesTotal={enquiries.length}
          batchesActive={activeBatches.length}
          batchesTotal={batches.length}
        />
      </div>
      <QuickActions />
    </>
  )
}
