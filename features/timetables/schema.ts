import { z } from "zod"

const uuidSchema = z.string().uuid()
const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}, "Enter a valid calendar date.")
const localTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)

export const timetableStatusSchema = z.enum(["active", "inactive", "archived"])
export const timetableListStatusSchema = z.enum(["active", "inactive", "archived", "all"])
export const weekdaySchema = z.number().int().min(1).max(7)

export const timetableSchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  batch_id: uuidSchema,
  professor_id: uuidSchema,
  subject_id: uuidSchema.nullable(),
  classroom_id: uuidSchema.nullable(),
  day_of_week: weekdaySchema,
  start_time: localTimeSchema,
  end_time: localTimeSchema,
  effective_from: dateOnlySchema,
  effective_until: dateOnlySchema.nullable(),
  status: timetableStatusSchema,
  created_by: uuidSchema,
  created_at: z.string(),
  updated_at: z.string(),
}).passthrough()

export const lectureSchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  timetable_id: uuidSchema.nullable(),
  batch_id: uuidSchema,
  professor_id: uuidSchema,
  subject_id: uuidSchema.nullable(),
  classroom_id: uuidSchema.nullable(),
  title: z.string().nullable(),
  starts_at: z.string(),
  ends_at: z.string(),
  original_starts_at: z.string().nullable(),
  original_local_date: dateOnlySchema.nullable(),
  topic: z.string().nullable(),
  notes: z.string().nullable(),
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]),
  cancellation_reason: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
}).passthrough()

export const academicHolidaySchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  branch_id: uuidSchema.nullable(),
  name: z.string(),
  description: z.string().nullable(),
  start_date: dateOnlySchema,
  end_date: dateOnlySchema,
  created_at: z.string(),
  updated_at: z.string(),
}).passthrough()

const holidayPayloadBaseSchema = z.object({
  name: z.string().trim().min(1, "Enter a holiday name.").max(160, "Holiday names can contain up to 160 characters."),
  description: z.string().trim().max(4000, "Description can contain up to 4,000 characters.").nullable(),
  branch_id: uuidSchema.nullable(),
  start_date: dateOnlySchema,
  end_date: dateOnlySchema,
}).strict()

export const holidayMutationPayloadSchema = holidayPayloadBaseSchema.superRefine((value, context) => {
  if (value.end_date < value.start_date) {
    context.addIssue({ code: "custom", path: ["end_date"], message: "End date must be on or after the start date." })
  }
})

export const holidayUpdatePayloadSchema = holidayPayloadBaseSchema.partial().strict().superRefine((value, context) => {
  if (Object.keys(value).length === 0) context.addIssue({ code: "custom", message: "Update at least one holiday field." })
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    context.addIssue({ code: "custom", path: ["end_date"], message: "End date must be on or after the start date." })
  }
})

export const timetablePaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const timetableListResponseSchema = z.object({
  data: z.object({ timetables: z.array(timetableSchema) }),
  pagination: timetablePaginationSchema,
}).passthrough()

export const timetableDetailResponseSchema = z.object({
  data: z.object({ timetable: timetableSchema }),
}).passthrough()

export const lectureListResponseSchema = z.object({
  data: z.object({ lectures: z.array(lectureSchema) }),
  pagination: timetablePaginationSchema,
}).passthrough()

export const lectureDetailResponseSchema = z.object({
  data: z.object({ lecture: lectureSchema }),
}).passthrough()

export const holidayListResponseSchema = z.object({
  data: z.object({ holidays: z.array(academicHolidaySchema) }),
  pagination: timetablePaginationSchema,
}).passthrough()

const timetablePayloadBaseSchema = z.object({
  batch_id: uuidSchema,
  professor_id: uuidSchema,
  subject_id: uuidSchema.nullable().optional(),
  classroom_id: uuidSchema.nullable().optional(),
  day_of_week: weekdaySchema,
  start_time: localTimeSchema,
  end_time: localTimeSchema,
  effective_from: dateOnlySchema,
  effective_until: dateOnlySchema.nullable().optional(),
}).strict()

export const timetableCreatePayloadSchema = timetablePayloadBaseSchema.superRefine((value, context) => {
  if (value.end_time <= value.start_time) {
    context.addIssue({ code: "custom", path: ["end_time"], message: "End time must be later than start time." })
  }
  if (value.effective_until && value.effective_until < value.effective_from) {
    context.addIssue({ code: "custom", path: ["effective_until"], message: "End date must be on or after the start date." })
  }
})

export const timetableUpdatePayloadSchema = timetablePayloadBaseSchema
  .omit({ batch_id: true })
  .partial()
  .strict()
  .superRefine((value, context) => {
    if (Object.keys(value).length === 0) {
      context.addIssue({ code: "custom", message: "Update at least one schedule field." })
    }
    if (value.start_time && value.end_time && value.end_time <= value.start_time) {
      context.addIssue({ code: "custom", path: ["end_time"], message: "End time must be later than start time." })
    }
    if (value.effective_from && value.effective_until && value.effective_until < value.effective_from) {
      context.addIssue({ code: "custom", path: ["effective_until"], message: "End date must be on or after the start date." })
    }
  })

export const timetableListParamsSchema = z.object({
  batch_id: uuidSchema.optional(),
  professor_id: uuidSchema.optional(),
  status: timetableStatusSchema.optional(),
  effective_on: dateOnlySchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().nonnegative().optional(),
}).strict()

export const lectureListParamsSchema = z.object({
  batch_id: uuidSchema.optional(),
  professor_id: uuidSchema.optional(),
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]).optional(),
  starts_after: z.string().datetime({ offset: true }).optional(),
  starts_before: z.string().datetime({ offset: true }).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().nonnegative().optional(),
}).strict().refine((value) => !value.starts_after || !value.starts_before || value.starts_before > value.starts_after, {
  path: ["starts_before"],
  message: "End date must be after the start date.",
})

export const holidayListParamsSchema = z.object({
  branch_id: uuidSchema.optional(),
  from_date: dateOnlySchema.optional(),
  to_date: dateOnlySchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().nonnegative().optional(),
}).strict().refine((value) => !value.from_date || !value.to_date || value.to_date >= value.from_date, {
  path: ["to_date"],
  message: "End date must be on or after the start date.",
})

export const generateLecturesResponseSchema = z.object({
  data: z.object({
    lectures: z.array(lectureSchema),
    generated_count: z.number().int().nonnegative(),
    skipped_occurrences: z.array(z.object({
      local_date: dateOnlySchema,
      reason: z.string(),
    }).passthrough()),
  }).passthrough(),
}).passthrough()

export const timetableFormSchema = z.object({
  branch_id: uuidSchema,
  course_id: uuidSchema,
  batch_id: uuidSchema,
  professor_id: uuidSchema,
  subject_id: uuidSchema.or(z.literal("")),
  classroom_id: uuidSchema.or(z.literal("")),
  day_of_week: weekdaySchema,
  start_time: localTimeSchema,
  end_time: localTimeSchema,
  effective_from: dateOnlySchema,
  effective_until: dateOnlySchema.or(z.literal("")),
}).strict().superRefine((value, context) => {
  if (value.end_time <= value.start_time) {
    context.addIssue({ code: "custom", path: ["end_time"], message: "End time must be later than start time." })
  }
  if (value.effective_until && value.effective_until < value.effective_from) {
    context.addIssue({ code: "custom", path: ["effective_until"], message: "End date must be on or after the start date." })
  }
})
