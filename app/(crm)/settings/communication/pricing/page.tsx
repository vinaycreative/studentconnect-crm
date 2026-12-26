import {
  COMMUNICATION_USAGE_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Channel pricing" }
export const instant = false

export default function CommunicationPricingSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_USAGE_ROUTES.pricing}
      backLink={{
        label: "Usage & allowances",
        href: "/settings/communication/usage",
      }}
    />
  )
}
