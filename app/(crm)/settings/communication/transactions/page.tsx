import { CreditsTransactionsView } from "@/features/communication"

export const metadata = { title: "Communication credits & transactions" }
export const instant = false

export default function CommunicationTransactionsSettingsPage() {
  return <CreditsTransactionsView />
}
