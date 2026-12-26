import {
  COMMUNICATION_SETTINGS_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication channels" }
export const instant = false

export default function CommunicationChannelsSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_SETTINGS_ROUTES.channels}
      backLink={{ label: "Communication settings", href: "/settings/communication" }}
    />
  )
}
