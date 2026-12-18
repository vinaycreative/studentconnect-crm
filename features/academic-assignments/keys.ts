import { instituteQueryKeys } from "@/features/institutes/keys"
import type { AssignmentListParams } from "./schema"

export const academicAssignmentKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-assignments"),
  list: (instituteId: string | null | undefined, params: AssignmentListParams) => instituteQueryKeys.scoped(instituteId, "academic-assignments", "list", params),
  detail: (instituteId: string | null | undefined, assignmentId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-assignments", "detail", assignmentId ?? null),
  submissions: (instituteId: string | null | undefined, assignmentId: string | null | undefined, limit: number, offset: number) => instituteQueryKeys.scoped(instituteId, "academic-assignments", assignmentId ?? null, "submissions", limit, offset),
  submission: (instituteId: string | null | undefined, assignmentId: string | null | undefined, submissionId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-assignments", assignmentId ?? null, "submission", submissionId ?? null),
  summary: (instituteId: string | null | undefined, assignmentId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-assignments", assignmentId ?? null, "summary"),
  student: (instituteId: string | null | undefined, studentId: string | null | undefined, status?: string) => instituteQueryKeys.scoped(instituteId, "academic-assignments", "student", studentId ?? null, status ?? "all"),
} as const
