import { RedesignedStudentManagementView } from "@/features/students/components/student-management-view"
import Link from "next/link"

export const metadata = { title: "Students" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function StudentsPage() { return <><div className="mb-4 flex justify-end"><Link href="/admissions/new" className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground">New admission</Link></div><RedesignedStudentManagementView /></> }
