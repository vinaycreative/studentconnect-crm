import { ChannelSettingsView } from "@/features/communication"

export const metadata = { title: "Communication channels" }
export const instant = false

export default function CommunicationChannelsSettingsPage() {
  return <ChannelSettingsView />
}
