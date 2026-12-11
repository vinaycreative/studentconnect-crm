import { instituteQueryKeys } from "@/features/institutes/keys"
import type { ListProfessorAssignmentsParams } from "./types"
export const professorAssignmentQueryKeys = {
  root: (i: string | null | undefined) => instituteQueryKeys.scoped(i, "professor-assignments"),
  list: (i: string | null | undefined, p?: ListProfessorAssignmentsParams) => instituteQueryKeys.scoped(i, "professor-assignments", "list", p ?? {}),
  professor: (i: string | null | undefined, professorId: string | null | undefined, p?: ListProfessorAssignmentsParams) => instituteQueryKeys.scoped(i, "professor-assignments", "professor", professorId ?? null, p ?? {}),
  batch: (i: string | null | undefined, batchId: string | null | undefined, p?: ListProfessorAssignmentsParams) => instituteQueryKeys.scoped(i, "professor-assignments", "batch", batchId ?? null, p ?? {}),
  detail: (i: string | null | undefined, id: string | null | undefined) => instituteQueryKeys.scoped(i, "professor-assignments", "detail", id ?? null),
} as const
