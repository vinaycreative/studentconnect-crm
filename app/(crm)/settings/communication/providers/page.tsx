import {
  COMMUNICATION_SETTINGS_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication providers" }
export const instant = false

export default function CommunicationProvidersSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_SETTINGS_ROUTES.providers}
      backLink={{ label: "Communication settings", href: "/settings/communication" }}
    />
  )
}
