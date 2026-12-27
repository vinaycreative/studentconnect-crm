import {
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication settings" }
export const instant = false

export default function CommunicationSettingsPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_SETTINGS_ROUTES.hub}
      backLink={{ label: "Settings", href: "/settings" }}
      links={[
        COMMUNICATION_SETTINGS_ROUTES.channels,
        COMMUNICATION_SETTINGS_ROUTES.policies,
        COMMUNICATION_SETTINGS_ROUTES.providers,
        COMMUNICATION_SETTINGS_ROUTES.senders,
        COMMUNICATION_SETTINGS_ROUTES.preferences,
      ]}
      secondarySection={{
        title: "Communication usage & credits",
        description:
          "Review allowances, managed selling prices, prepaid credit purchases, and ledger transactions.",
        links: [
          COMMUNICATION_USAGE_ROUTES.usage,
          COMMUNICATION_USAGE_ROUTES.pricing,
          COMMUNICATION_USAGE_ROUTES.credits,
          COMMUNICATION_USAGE_ROUTES.transactions,
        ],
      }}
    />
  )
}
