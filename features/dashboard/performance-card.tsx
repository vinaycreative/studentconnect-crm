import { MessageSquareTextIcon, UsersIcon, WalletIcon } from "lucide-react"

import { ProgressMeter } from "@/components/shared/progress-meter"
import { SectionCard } from "@/components/shared/section-card"
import { formatCurrency } from "@/lib/format"

type PerformanceCardProps = {
  feesCollected: number
  feesOutstanding: number
  enquiriesConverted: number
  enquiriesTotal: number
  batchesActive: number
  batchesTotal: number
}

const percentOf = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0)

export function PerformanceCard({
  feesCollected,
  feesOutstanding,
  enquiriesConverted,
  enquiriesTotal,
  batchesActive,
  batchesTotal,
}: PerformanceCardProps) {
  const feesDue = feesCollected + feesOutstanding

  return (
    <SectionCard title="Performance" description="This session so far.">
      <div className="space-y-5">
        <ProgressMeter
          label="Fee collection"
          icon={WalletIcon}
          percent={percentOf(feesCollected, feesDue)}
          detail={`${formatCurrency(feesCollected)} of ${formatCurrency(feesDue)}`}
        />
        <ProgressMeter
          label="Enquiry conversion"
          icon={MessageSquareTextIcon}
          percent={percentOf(enquiriesConverted, enquiriesTotal)}
          detail={`${enquiriesConverted} of ${enquiriesTotal} enquiries`}
          tone="blue"
        />
        <ProgressMeter
          label="Batches running"
          icon={UsersIcon}
          percent={percentOf(batchesActive, batchesTotal)}
          detail={`${batchesActive} of ${batchesTotal} batches`}
          tone="amber"
        />
      </div>
    </SectionCard>
  )
}
