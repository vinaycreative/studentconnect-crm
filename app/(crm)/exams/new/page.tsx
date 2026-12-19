import { Suspense } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { ExamCreationWizard } from "@/features/exams"

export const metadata = { title: "New Examination" }
export const instant = false

export default function NewExamPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <ExamCreationWizard />
    </Suspense>
  )
}
