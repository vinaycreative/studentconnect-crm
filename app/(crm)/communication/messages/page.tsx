import {
  COMMUNICATION_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Messages" }
export const instant = false

export default function CommunicationMessagesPage() {
  return <CommunicationRouteFoundation route={COMMUNICATION_ROUTES.messages} />
}
