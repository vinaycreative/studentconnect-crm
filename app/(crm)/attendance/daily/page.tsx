import { AttendanceWorkspace } from "@/features/attendance/components/attendance-workspace"

export const metadata = { title: "Daily attendance" }
export const instant = false

export default function DailyAttendancePage() {
  return <AttendanceWorkspace view="daily" />
}
