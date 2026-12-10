import type { z } from "zod"

import type {
  academicSubjectSchema,
  academicSubjectStatusSchema,
  createSubjectPayloadSchema,
  listSubjectsParamsSchema,
  subjectFormSchema,
  subjectPaginationSchema,
  subjectsListResponseSchema,
  updateSubjectPayloadSchema,
} from "./schema"

export type AcademicSubjectStatus = z.infer<typeof academicSubjectStatusSchema>

export type AcademicSubject = z.infer<typeof academicSubjectSchema>

export type SubjectPagination = z.infer<typeof subjectPaginationSchema>

export type SubjectsListResult = z.infer<typeof subjectsListResponseSchema>

export type ListSubjectsParams = z.infer<typeof listSubjectsParamsSchema>

export type CreateSubjectInput = z.infer<typeof createSubjectPayloadSchema>

export type UpdateSubjectInput = z.infer<typeof updateSubjectPayloadSchema>

export type SubjectFormValues = z.infer<typeof subjectFormSchema>

export type SubjectStatusFilter =
  | "non_archived"
  | "active"
  | "inactive"
  | "archived"
  | "all"

export type SubjectLifecycleAction = "deactivate" | "reactivate" | "archive"
