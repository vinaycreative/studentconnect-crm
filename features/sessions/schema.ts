import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"
import { isValidCalendarDate } from "@/features/employees/schema"

import type {
  AcademicSession,
  AcademicSessionFormValues,
  CreateAcademicSessionInput,
  UpdateAcademicSessionInput,
} from "./types"

export const ACADEMIC_SESSION_STATUSES = [
  "upcoming",
  "active",
  "completed",
  "archived",
] as const

export const academicSessionStatusSchema = z.enum(ACADEMIC_SESSION_STATUSES)

export const SESSION_NAME_MAX_LENGTH = 160
export const SESSION_SEARCH_MAX_LENGTH = 120
export const SESSION_DEFAULT_PAGE_LIMIT = 50
export const SESSION_MAX_PAGE_LIMIT = 100

export { isValidCalendarDate }

const calendarDatePayloadSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, "Enter a valid date in YYYY-MM-DD format")

const sessionNamePayloadSchema = z
  .string()
  .trim()
  .min(1, "Enter a session name")
  .max(
    SESSION_NAME_MAX_LENGTH,
    `Keep session name under ${SESSION_NAME_MAX_LENGTH} characters`
  )

export const academicSessionSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  name: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  status: academicSessionStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
})

export const academicSessionPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const academicSessionsListResponseSchema = z.object({
  data: z.object({
    sessions: z.array(academicSessionSchema),
  }),
  pagination: academicSessionPaginationSchema,
})

export const academicSessionDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    session: academicSessionSchema,
  })
)

export const listAcademicSessionsParamsSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(SESSION_SEARCH_MAX_LENGTH)
      .optional(),
    status: academicSessionStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    start_date_from: calendarDatePayloadSchema.optional(),
    start_date_to: calendarDatePayloadSchema.optional(),
    end_date_from: calendarDatePayloadSchema.optional(),
    end_date_to: calendarDatePayloadSchema.optional(),
    limit: z.number().int().min(1).max(SESSION_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()
  .refine(
    (params) =>
      !params.start_date_from ||
      !params.start_date_to ||
      params.start_date_to >= params.start_date_from,
    {
      message: "Start date upper bound must be on or after the lower bound",
      path: ["start_date_to"],
    }
  )
  .refine(
    (params) =>
      !params.end_date_from ||
      !params.end_date_to ||
      params.end_date_to >= params.end_date_from,
    {
      message: "End date upper bound must be on or after the lower bound",
      path: ["end_date_to"],
    }
  )

export const createSessionPayloadSchema = z
  .object({
    name: sessionNamePayloadSchema,
    start_date: calendarDatePayloadSchema,
    end_date: calendarDatePayloadSchema,
  })
  .strict()
  .refine((values) => values.end_date >= values.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  })

export const updateSessionPayloadSchema = z
  .object({
    name: sessionNamePayloadSchema.optional(),
    start_date: calendarDatePayloadSchema.optional(),
    end_date: calendarDatePayloadSchema.optional(),
  })
  .strict()
  .refine((values) => Object.keys(values).length > 0, {
    message: "At least one field must be updated",
  })
  .refine(
    (values) =>
      !values.start_date ||
      !values.end_date ||
      values.end_date >= values.start_date,
    {
      message: "End date must be on or after start date",
      path: ["end_date"],
    }
  )

export const sessionFormSchema = z
  .object({
    name: sessionNamePayloadSchema,
    start_date: z
      .string()
      .trim()
      .min(1, "Select a start date")
      .refine(isValidCalendarDate, "Enter a valid start date (YYYY-MM-DD)"),
    end_date: z
      .string()
      .trim()
      .min(1, "Select an end date")
      .refine(isValidCalendarDate, "Enter a valid end date (YYYY-MM-DD)"),
  })
  .refine((values) => values.end_date >= values.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  })

export function toCreateSessionPayload(
  values: AcademicSessionFormValues
): CreateAcademicSessionInput {
  return createSessionPayloadSchema.parse({
    name: values.name.trim(),
    start_date: values.start_date.trim(),
    end_date: values.end_date.trim(),
  })
}

export type UpdateSessionPatchResult =
  | { kind: "no_changes" }
  | { kind: "valid"; payload: UpdateAcademicSessionInput }

export function buildUpdateSessionPatch(
  values: AcademicSessionFormValues,
  initial: AcademicSession
): UpdateSessionPatchResult {
  const patch: UpdateAcademicSessionInput = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const nextStartDate = values.start_date.trim()
  if (nextStartDate !== initial.start_date) {
    patch.start_date = nextStartDate
  }

  const nextEndDate = values.end_date.trim()
  if (nextEndDate !== initial.end_date) {
    patch.end_date = nextEndDate
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  return {
    kind: "valid",
    payload: updateSessionPayloadSchema.parse(patch),
  }
}
