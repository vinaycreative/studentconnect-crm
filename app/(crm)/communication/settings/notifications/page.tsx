import { NotificationPreferencesView } from "@/features/communication"

export const metadata = { title: "Notification preferences" }
export const instant = false

export default function CommunicationSettingsNotificationsPage() {
  return <NotificationPreferencesView />
}
