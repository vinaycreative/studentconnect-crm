import type { z } from "zod"

import type {
  academicSessionPaginationSchema,
  academicSessionSchema,
  academicSessionStatusSchema,
  academicSessionsListResponseSchema,
  createSessionPayloadSchema,
  listAcademicSessionsParamsSchema,
  sessionFormSchema,
  updateSessionPayloadSchema,
} from "./schema"

export type AcademicSessionStatus = z.infer<typeof academicSessionStatusSchema>

export type AcademicSession = z.infer<typeof academicSessionSchema>

export type AcademicSessionPagination = z.infer<
  typeof academicSessionPaginationSchema
>

export type AcademicSessionsListResult = z.infer<
  typeof academicSessionsListResponseSchema
>

export type ListAcademicSessionsParams = z.infer<
  typeof listAcademicSessionsParamsSchema
>

export type CreateAcademicSessionInput = z.infer<
  typeof createSessionPayloadSchema
>

export type UpdateAcademicSessionInput = z.infer<
  typeof updateSessionPayloadSchema
>

export type AcademicSessionFormValues = z.infer<typeof sessionFormSchema>

export type AcademicSessionStatusFilter =
  | "non_archived"
  | "upcoming"
  | "active"
  | "completed"
  | "archived"
  | "all"

export type AcademicSessionLifecycleAction =
  | "activate"
  | "complete"
  | "archive"
