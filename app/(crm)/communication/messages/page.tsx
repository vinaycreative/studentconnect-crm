import { Suspense } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { MessagesManagementView } from "@/features/communication"

export const metadata = { title: "Messages" }
export const instant = false

export default function CommunicationMessagesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <MessagesManagementView />
    </Suspense>
  )
}
