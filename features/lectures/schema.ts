import { z } from "zod"

const uuid = z.string().uuid()
const lectureStatus = z.enum(["scheduled", "in_progress", "completed", "cancelled"])
const offsetDateTime = z.string().datetime({ offset: true })

export const lectureSchema = z.object({
  id: uuid,
  institute_id: uuid,
  timetable_id: uuid.nullable(),
  batch_id: uuid,
  professor_id: uuid,
  subject_id: uuid.nullable(),
  classroom_id: uuid.nullable(),
  title: z.string().nullable(),
  starts_at: offsetDateTime,
  ends_at: offsetDateTime,
  original_starts_at: offsetDateTime.nullable(),
  original_local_date: z.string().nullable(),
  topic: z.string().nullable(),
  notes: z.string().nullable(),
  status: lectureStatus,
  cancellation_reason: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
}).passthrough()

export const lectureListResponseSchema = z.object({
  data: z.object({ lectures: z.array(lectureSchema) }),
  pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }),
}).passthrough()

export const lectureDetailResponseSchema = z.object({ data: z.object({ lecture: lectureSchema }) }).passthrough()

export const lectureCreateSchema = z.object({
  batch_id: uuid,
  professor_id: uuid,
  subject_id: uuid.nullable().optional(),
  classroom_id: uuid.nullable().optional(),
  title: z.string().trim().max(200).nullable().optional(),
  topic: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  starts_at: offsetDateTime,
  ends_at: offsetDateTime,
}).strict().superRefine((value, context) => {
  if (Date.parse(value.ends_at) <= Date.parse(value.starts_at)) {
    context.addIssue({ code: "custom", path: ["ends_at"], message: "End time must be after start time." })
  }
})

export const lectureRescheduleSchema = z.object({
  starts_at: offsetDateTime,
  ends_at: offsetDateTime,
  professor_id: uuid.optional(),
  classroom_id: uuid.nullable().optional(),
}).strict().superRefine((value, context) => {
  if (Date.parse(value.ends_at) <= Date.parse(value.starts_at)) {
    context.addIssue({ code: "custom", path: ["ends_at"], message: "End time must be after start time." })
  }
})

export const lectureSubstituteSchema = z.object({ professor_id: uuid, reason: z.string().trim().min(1).max(1000) }).strict()
export const lectureCancelSchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict()

export type Lecture = z.infer<typeof lectureSchema>
export type LectureStatus = z.infer<typeof lectureStatus>
export type CreateLectureInput = z.infer<typeof lectureCreateSchema>
export type RescheduleLectureInput = z.infer<typeof lectureRescheduleSchema>
