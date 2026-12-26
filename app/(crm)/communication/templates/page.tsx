import {
  COMMUNICATION_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Templates" }
export const instant = false

export default function CommunicationTemplatesPage() {
  return <CommunicationRouteFoundation route={COMMUNICATION_ROUTES.templates} />
}
