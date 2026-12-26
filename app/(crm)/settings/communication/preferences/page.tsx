import {
  COMMUNICATION_SETTINGS_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication preferences" }
export const instant = false

export default function CommunicationPreferencesSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_SETTINGS_ROUTES.preferences}
      backLink={{ label: "Settings", href: "/settings" }}
    />
  )
}
