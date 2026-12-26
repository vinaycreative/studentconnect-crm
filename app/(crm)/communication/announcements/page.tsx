import {
  COMMUNICATION_ROUTES,
  CommunicationRouteFoundation,
} from "@/features/communication"

export const metadata = { title: "Announcements" }
export const instant = false

export default function CommunicationAnnouncementsPage() {
  return (
    <CommunicationRouteFoundation route={COMMUNICATION_ROUTES.announcements} />
  )
}
