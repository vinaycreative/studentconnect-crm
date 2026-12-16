import { Suspense } from "react"
import { AdmissionWorkspace } from "@/features/admissions/components/admission-workspace"

export const metadata = { title: "New admission" }
export const instant = false
export default function NewAdmissionPage() {
  return <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading admission workspace…</div>}><AdmissionWorkspace /></Suspense>
}
