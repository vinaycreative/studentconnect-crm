import {
  COMMUNICATION_USAGE_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Credit purchases" }
export const instant = false

export default function CommunicationCreditsSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_USAGE_ROUTES.credits}
      backLink={{
        label: "Usage & allowances",
        href: "/settings/communication/usage",
      }}
    />
  )
}
