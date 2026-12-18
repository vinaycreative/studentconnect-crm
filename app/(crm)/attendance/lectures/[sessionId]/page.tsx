import { LectureAttendanceDetail } from "@/features/attendance/components/lecture-attendance-detail"

export const metadata = { title: "Lecture attendance details" }
export const instant = false

export default async function LectureAttendanceDetailPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params
  return <LectureAttendanceDetail sessionId={sessionId} />
}
