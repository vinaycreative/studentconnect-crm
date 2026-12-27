import { MessagesComposerWorkspace } from "@/features/communication"

export const metadata = { title: "Messages" }
export const instant = false

export default function CommunicationMessagesPage() {
  return <MessagesComposerWorkspace />
}
