import {
  COMMUNICATION_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Delivery History" }
export const instant = false

export default function CommunicationDeliveriesPage() {
  return (
    <CommunicationRouteFoundation route={COMMUNICATION_ROUTES.deliveries} />
  )
}
