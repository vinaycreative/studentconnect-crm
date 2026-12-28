import { SenderIdentitiesView } from "@/features/communication"

export const metadata = { title: "Sender identities" }
export const instant = false

export default function CommunicationSettingsSendersPage() {
  return <SenderIdentitiesView />
}
