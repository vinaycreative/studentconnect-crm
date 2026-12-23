import { WebsiteWorkspaceView } from "@/features/websites"

export const metadata = { title: "Website" }
// This client route runs behind the CRM auth and institute guards.
export const instant = false

export default function WebsitePage() {
  return <WebsiteWorkspaceView />
}
