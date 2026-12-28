import { UsageAllowancesView } from "@/features/communication"

export const metadata = { title: "Usage & Credits" }
export const instant = false

export default function CommunicationSettingsUsagePage() {
  return <UsageAllowancesView />
}
