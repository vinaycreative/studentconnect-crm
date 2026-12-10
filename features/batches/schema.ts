import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"
import { isValidCalendarDate } from "@/features/employees/schema"

import type {
  AcademicBatch,
  BatchFormValues,
  CreateBatchInput,
  UpdateBatchInput,
} from "./types"

export const BATCH_STATUSES = [
  "upcoming",
  "active",
  "completed",
  "cancelled",
  "archived",
] as const

export const BATCH_CREATE_STATUSES = ["upcoming", "active"] as const

export const BATCH_NAME_MAX_LENGTH = 160
export const BATCH_DESCRIPTION_MAX_LENGTH = 4000
export const BATCH_CAPACITY_MIN = 1
export const BATCH_CAPACITY_MAX = 100000
export const BATCH_SEARCH_MAX_LENGTH = 120
export const BATCH_DEFAULT_PAGE_LIMIT = 50
export const BATCH_MAX_PAGE_LIMIT = 100

export { isValidCalendarDate }

export const academicBatchStatusSchema = z.enum(BATCH_STATUSES)
export const batchCreateStatusSchema = z.enum(BATCH_CREATE_STATUSES)

const batchEntityStatusSchema = z.enum(["active", "inactive", "archived"])
const batchSessionStatusSchema = z.enum([
  "upcoming",
  "active",
  "completed",
  "archived",
])

export const batchBranchSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  status: batchEntityStatusSchema,
})

export const batchCourseSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  status: batchEntityStatusSchema,
})

export const batchSessionSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  start_date: z.string(),
  end_date: z.string(),
  status: batchSessionStatusSchema,
})

export const academicBatchSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  branch_id: z.string().uuid(),
  course_id: z.string().uuid(),
  session_id: z.string().uuid().nullable(),
  code: z.string().min(1),
  name: z.string(),
  description: z.string().nullable(),
  capacity: z.number().int().nullable(),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  status: academicBatchStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
  branch: batchBranchSummarySchema,
  course: batchCourseSummarySchema,
  session: batchSessionSummarySchema.nullable(),
})

export const batchPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const batchesListResponseSchema = z.object({
  data: z.object({
    batches: z.array(academicBatchSchema),
  }),
  pagination: batchPaginationSchema,
})

export const batchDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    batch: academicBatchSchema,
  })
)

const batchNamePayloadSchema = z
  .string()
  .trim()
  .min(1, "Enter a batch name")
  .max(
    BATCH_NAME_MAX_LENGTH,
    `Keep batch name under ${BATCH_NAME_MAX_LENGTH} characters`
  )

const batchDescriptionPayloadSchema = z
  .string()
  .trim()
  .min(1, "Description cannot be blank; omit or pass null instead")
  .max(
    BATCH_DESCRIPTION_MAX_LENGTH,
    `Keep description under ${BATCH_DESCRIPTION_MAX_LENGTH} characters`
  )
  .nullable()

const batchCapacityPayloadSchema = z
  .number()
  .int("Capacity must be a whole number")
  .min(
    BATCH_CAPACITY_MIN,
    `Capacity must be at least ${BATCH_CAPACITY_MIN}`
  )
  .max(
    BATCH_CAPACITY_MAX,
    `Capacity cannot exceed ${BATCH_CAPACITY_MAX.toLocaleString()}`
  )
  .nullable()

const batchCalendarDatePayloadSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, "Enter a valid date in YYYY-MM-DD format")
  .nullable()

export const listBatchesParamsSchema = z
  .object({
    search: z.string().trim().max(BATCH_SEARCH_MAX_LENGTH).optional(),
    branch_id: z.string().uuid().optional(),
    course_id: z.string().uuid().optional(),
    session_id: z.string().uuid().optional(),
    status: academicBatchStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    limit: z.number().int().min(1).max(BATCH_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const createBatchPayloadSchema = z
  .object({
    branch_id: z.string().uuid("Select an accessible active branch"),
    course_id: z.string().uuid("Select an active course"),
    name: batchNamePayloadSchema,
    session_id: z.string().uuid().nullable().optional(),
    description: batchDescriptionPayloadSchema.optional(),
    capacity: batchCapacityPayloadSchema.optional(),
    start_date: batchCalendarDatePayloadSchema.optional(),
    end_date: batchCalendarDatePayloadSchema.optional(),
    status: batchCreateStatusSchema.optional(),
  })
  .strict()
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

export const updateBatchPayloadSchema = z
  .object({
    name: batchNamePayloadSchema.optional(),
    session_id: z.string().uuid().nullable().optional(),
    description: batchDescriptionPayloadSchema.optional(),
    capacity: batchCapacityPayloadSchema.optional(),
    start_date: batchCalendarDatePayloadSchema.optional(),
    end_date: batchCalendarDatePayloadSchema.optional(),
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

const optionalSessionIdFormSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || z.string().uuid().safeParse(value).success,
    "Select a valid academic session"
  )

const optionalCalendarDateFormSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || isValidCalendarDate(value),
    "Enter a valid date in YYYY-MM-DD format"
  )

export const batchFormSchema = z
  .object({
    branch_id: z.string().uuid("Select an accessible active branch"),
    course_id: z.string().uuid("Select an active course available at this branch"),
    session_id: optionalSessionIdFormSchema,
    name: batchNamePayloadSchema,
    description: z
      .string()
      .trim()
      .max(
        BATCH_DESCRIPTION_MAX_LENGTH,
        `Keep description under ${BATCH_DESCRIPTION_MAX_LENGTH} characters`
      ),
    capacity: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || /^\d+$/.test(value),
        "Capacity must be a positive whole number"
      )
      .refine((value) => {
        if (value === "") {
          return true
        }
        const parsed = Number(value)
        return (
          Number.isSafeInteger(parsed) &&
          parsed >= BATCH_CAPACITY_MIN &&
          parsed <= BATCH_CAPACITY_MAX
        )
      }, `Capacity must be between ${BATCH_CAPACITY_MIN} and ${BATCH_CAPACITY_MAX.toLocaleString()}`),
    start_date: optionalCalendarDateFormSchema,
    end_date: optionalCalendarDateFormSchema,
    status: batchCreateStatusSchema,
  })
  .refine(
    (values) => {
      const start = values.start_date.trim()
      const end = values.end_date.trim()
      return !start || !end || end >= start
    },
    {
      message: "End date must be on or after start date",
      path: ["end_date"],
    }
  )

export function toCreateBatchPayload(
  values: BatchFormValues
): CreateBatchInput {
  const trimmedSessionId = values.session_id.trim()
  const trimmedDescription = values.description.trim()
  const trimmedCapacity = values.capacity.trim()
  const trimmedStartDate = values.start_date.trim()
  const trimmedEndDate = values.end_date.trim()

  return createBatchPayloadSchema.parse({
    branch_id: values.branch_id,
    course_id: values.course_id,
    name: values.name.trim(),
    status: values.status,
    ...(trimmedSessionId.length > 0 ? { session_id: trimmedSessionId } : {}),
    ...(trimmedDescription.length > 0
      ? { description: trimmedDescription }
      : {}),
    ...(trimmedCapacity.length > 0
      ? { capacity: Number(trimmedCapacity) }
      : {}),
    ...(trimmedStartDate.length > 0 ? { start_date: trimmedStartDate } : {}),
    ...(trimmedEndDate.length > 0 ? { end_date: trimmedEndDate } : {}),
  })
}

export type UpdateBatchPatchResult =
  | { kind: "no_changes" }
  | { kind: "invalid_dates"; message: string }
  | { kind: "valid"; payload: UpdateBatchInput }

export function buildUpdateBatchPatch(
  values: BatchFormValues,
  initial: AcademicBatch
): UpdateBatchPatchResult {
  const patch: UpdateBatchInput = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const trimmedSessionId = values.session_id.trim()
  const nextSessionId = trimmedSessionId.length > 0 ? trimmedSessionId : null
  if (nextSessionId !== initial.session_id) {
    patch.session_id = nextSessionId
  }

  const trimmedDescription = values.description.trim()
  const initialDescription = initial.description?.trim() ?? ""
  if (trimmedDescription !== initialDescription) {
    patch.description = trimmedDescription.length > 0 ? trimmedDescription : null
  }

  const trimmedCapacity = values.capacity.trim()
  const nextCapacity =
    trimmedCapacity.length > 0 ? Number(trimmedCapacity) : null
  if (nextCapacity !== initial.capacity) {
    patch.capacity = nextCapacity
  }

  const trimmedStartDate = values.start_date.trim()
  const nextStartDate = trimmedStartDate.length > 0 ? trimmedStartDate : null
  if (nextStartDate !== initial.start_date) {
    patch.start_date = nextStartDate
  }

  const trimmedEndDate = values.end_date.trim()
  const nextEndDate = trimmedEndDate.length > 0 ? trimmedEndDate : null
  if (nextEndDate !== initial.end_date) {
    patch.end_date = nextEndDate
  }

  const effectiveStartDate =
    patch.start_date !== undefined ? patch.start_date : initial.start_date
  const effectiveEndDate =
    patch.end_date !== undefined ? patch.end_date : initial.end_date

  if (
    effectiveStartDate &&
    effectiveEndDate &&
    effectiveEndDate < effectiveStartDate
  ) {
    return {
      kind: "invalid_dates",
      message: "End date must be on or after start date",
    }
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  return {
    kind: "valid",
    payload: updateBatchPayloadSchema.parse(patch),
  }
}
