import { Suspense } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { DeliveriesManagementView } from "@/features/communication"

export const metadata = { title: "Delivery History" }
export const instant = false

export default function CommunicationDeliveriesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <DeliveriesManagementView />
    </Suspense>
  )
}
