import {
  COMMUNICATION_SETTINGS_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Sender identities" }
export const instant = false

export default function CommunicationSendersSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_SETTINGS_ROUTES.senders}
      backLink={{ label: "Communication settings", href: "/settings/communication" }}
    />
  )
}
