import { UsageAllowancesView } from "@/features/communication"

export const metadata = { title: "Communication usage & allowances" }
export const instant = false

export default function CommunicationUsageSettingsPage() {
  return <UsageAllowancesView />
}
