import { StudentFinanceAccountPage } from "@/features/fees/components/student-finance-account-page"

export const metadata = { title: "Student fee account · Fees & Finance" }
export const instant = false

export default async function StudentFinanceAccountRoute({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params
  return <StudentFinanceAccountPage studentId={studentId} />
}
