import {
  COMMUNICATION_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Communication" }
export const instant = false

export default function CommunicationOverviewPage() {
  return (
    <CommunicationRouteFoundation
      route={COMMUNICATION_ROUTES.overview}
      links={[
        COMMUNICATION_ROUTES.messages,
        COMMUNICATION_ROUTES.announcements,
        COMMUNICATION_ROUTES.automations,
        COMMUNICATION_ROUTES.templates,
        COMMUNICATION_ROUTES.deliveries,
      ]}
    />
  )
}
