import { AttendanceWorkspace } from "@/features/attendance/components/attendance-workspace"

export const metadata = { title: "Reception history" }
export const instant = false

export default function ReceptionHistoryPage() {
  return <AttendanceWorkspace view="reception" />
}
