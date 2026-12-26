import {
  COMMUNICATION_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Automations" }
export const instant = false

export default function CommunicationAutomationsPage() {
  return (
    <CommunicationRouteFoundation route={COMMUNICATION_ROUTES.automations} />
  )
}
