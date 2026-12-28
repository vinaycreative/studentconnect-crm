import type { ReactNode } from "react"

import { CommunicationSettingsLayout } from "@/features/communication"

export default function CommunicationSettingsRouteLayout({
  children,
}: {
  children: ReactNode
}) {
  return <CommunicationSettingsLayout>{children}</CommunicationSettingsLayout>
}
