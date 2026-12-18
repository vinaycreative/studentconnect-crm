import { AttendanceWorkspace } from "@/features/attendance/components/attendance-workspace"

export const metadata = { title: "Lecture attendance" }
export const instant = false

export default function LectureAttendancePage() {
  return <AttendanceWorkspace view="lecture" />
}
