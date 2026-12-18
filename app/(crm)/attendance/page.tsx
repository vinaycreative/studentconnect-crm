import { ReceptionAttendanceView } from "@/features/attendance/components/reception-attendance-view"

export const metadata = { title: "Reception scanner" }

export default async function ReceptionScannerPage({ searchParams }: { searchParams: Promise<{ lecture_id?: string; branch_id?: string }> }) {
  const params = await searchParams
  return <ReceptionAttendanceView lectureContextId={params.lecture_id} lectureContextBranchId={params.branch_id} />
}
