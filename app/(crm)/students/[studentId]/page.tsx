import { StudentProfilePage } from "@/features/students/components/student-profile-page"

export const metadata = { title: "Student profile" }
export const instant = false

export default async function StudentProfileRoute({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params
  return <StudentProfilePage studentId={studentId} />
}
