import {
  COMMUNICATION_USAGE_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication transactions" }
export const instant = false

export default function CommunicationTransactionsSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_USAGE_ROUTES.transactions}
      backLink={{
        label: "Usage & allowances",
        href: "/settings/communication/usage",
      }}
    />
  )
}
