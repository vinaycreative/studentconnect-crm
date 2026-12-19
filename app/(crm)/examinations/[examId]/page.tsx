import { Suspense } from "react"
import { ExaminationDetailPage } from "@/features/examinations"

export const metadata = { title: "Examination details" }
export const instant = false

export default async function ExamDetailRoute({ params }: PageProps<"/examinations/[examId]">) {
  const { examId } = await params
  return <Suspense fallback={<div className="space-y-3"><div className="h-8 w-1/2 animate-pulse rounded bg-muted"/><div className="h-64 animate-pulse rounded-xl bg-muted"/></div>}><ExaminationDetailPage examId={examId} /></Suspense>
}
