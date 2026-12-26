import {
  COMMUNICATION_USAGE_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication usage & allowances" }
export const instant = false

export default function CommunicationUsageSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_USAGE_ROUTES.usage}
      backLink={{ label: "Settings", href: "/settings" }}
      links={[
        COMMUNICATION_USAGE_ROUTES.pricing,
        COMMUNICATION_USAGE_ROUTES.credits,
        COMMUNICATION_USAGE_ROUTES.transactions,
      ]}
    />
  )
}
