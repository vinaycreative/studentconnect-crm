import { Suspense } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { ExamDetailsView } from "@/features/exams"

export const metadata = { title: "Examination Details" }
export const instant = false

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ examId: string }>
}) {
  const { examId } = await params
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-72 w-full" />
        </div>
      }
    >
      <ExamDetailsView examId={examId} />
    </Suspense>
  )
}
