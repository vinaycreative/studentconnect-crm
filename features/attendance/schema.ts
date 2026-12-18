import { z } from "zod"

const uuid = z.string().uuid()

export const receptionVisitSchema = z.object({
  id: uuid,
  institute_id: uuid,
  branch_id: uuid,
  student_id: uuid,
  attendance_date: z.string(),
  checked_in_at: z.string(),
  checked_out_at: z.string().nullable(),
  status: z.enum(["open", "closed", "voided"]),
  source: z.enum(["card_scan", "manual"]),
}).passthrough()

export const receptionVisitListItemSchema = z.object({
  visit: receptionVisitSchema,
  student: z.object({
    id: uuid,
    student_code: z.string(),
    name: z.string(),
    photo_url: z.string().nullable(),
  }).passthrough(),
  branch: z.object({ id: uuid, code: z.string(), name: z.string() }).passthrough(),
})

export const visitListResponseSchema = z.object({
  data: z.object({ visits: z.array(receptionVisitListItemSchema) }),
  pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }),
})

export const lectureSchema = z.object({
  id: uuid,
  institute_id: uuid,
  timetable_id: uuid.nullable().optional(),
  batch_id: uuid,
  professor_id: uuid.optional(),
  subject_id: uuid.nullable().optional(),
  classroom_id: uuid.nullable().optional(),
  title: z.string().nullable().optional(),
  topic: z.string().nullable().optional(),
  starts_at: z.string(),
  ends_at: z.string(),
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]),
}).passthrough()

export const lectureListResponseSchema = z.object({
  data: z.object({ lectures: z.array(lectureSchema) }),
  pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().positive(), offset: z.number().nonnegative() }),
})

export const attendanceOutcomeSchema = z.enum([
  "recorded",
  "already_recorded",
  "lecture_selection_required",
  "enrollment_selection_required",
  "attendance_window_restricted",
  "no_applicable_lecture",
  "fee_approval_required",
  "attendance_finalized",
  "attendance_denied",
])

const identitySchema = z.object({ id: uuid, student_code: z.string(), name: z.string(), photo_url: z.string().nullable() }).passthrough()
const summarySchema = z.object({ id: uuid.optional(), lecture_id: uuid.optional(), enrollment_id: uuid.optional(), title: z.string().nullable().optional(), course_id: uuid.optional(), course_name: z.string().optional(), batch_id: uuid.optional(), batch_name: z.string().optional(), branch_id: uuid.optional(), starts_at: z.string().optional(), ends_at: z.string().optional(), status: z.string().optional() }).passthrough()
const installmentOverdueSchema = z.object({ installment_id: uuid.optional(), name: z.string().nullable().optional(), due_date: z.string(), amount: z.coerce.number().nonnegative(), outstanding_amount: z.coerce.number().nonnegative(), overdue_days: z.number().int().nonnegative() }).passthrough()

export const unifiedAttendanceDataSchema = z.object({
  outcome: attendanceOutcomeSchema,
  reception: z.object({ outcome: z.string(), visit_created: z.boolean() }).passthrough().optional(),
  visit: receptionVisitSchema.optional(),
  student: identitySchema.optional(),
  branch: z.object({ id: uuid, code: z.string(), name: z.string() }).passthrough().optional(),
  lecture: summarySchema.optional(),
  lecture_candidates: z.array(summarySchema).optional(),
  enrollment_candidates: z.array(z.record(z.string(), z.unknown())).optional(),
  fee_eligibility: z.object({
    eligibility: z.enum(["clear", "overdue"]),
    fee_agreement_id: uuid.nullable(),
    currency: z.string().nullable(),
    overdue_amount: z.coerce.number().nonnegative(),
    installments: z.array(installmentOverdueSchema),
    evaluated_on: z.string(),
  }).passthrough().optional(),
  attendance: z.object({ recorded: z.boolean(), session_id: uuid.optional(), record_id: uuid.optional(), status: z.string().optional() }).passthrough().optional(),
  daily_attendance: z.object({ outcome: z.string(), reason: z.string().nullable().optional(), attendance_date: z.string().optional(), status: z.string().optional() }).passthrough().optional(),
  approval_request: z.object({ required: z.literal(true), visit_id: uuid, lecture_id: uuid, enrollment_id: uuid }).passthrough().optional(),
  approval: z.object({ decision: z.enum(["approved", "denied"]), reason: z.string(), event_id: uuid.optional() }).passthrough().nullable().optional(),
}).passthrough()

export const unifiedAttendanceResponseSchema = z.object({ data: unifiedAttendanceDataSchema }).passthrough()
export const checkVisitPayloadSchema = z.object({ branch_id: uuid, card_token: z.string().trim().min(1).max(256), lecture_id: uuid.optional(), enrollment_id: uuid.optional() }).strict()
export const manualVisitPayloadSchema = z.object({ branch_id: uuid, student_id: uuid, reason: z.string().trim().min(1).max(1000), lecture_id: uuid.optional(), enrollment_id: uuid.optional() }).strict()
export const feeDecisionPayloadSchema = z.object({ branch_id: uuid, card_token: z.string().trim().min(1).max(256).optional(), student_id: uuid.optional(), visit_id: uuid, lecture_id: uuid, enrollment_id: uuid, decision: z.enum(["approve", "deny"]), reason: z.string().trim().min(1).max(1000), idempotency_key: uuid }).strict().refine((value) => Boolean(value.card_token) !== Boolean(value.student_id), { message: "Provide exactly one of card_token or student_id" })

export const feeDecisionResponseSchema = unifiedAttendanceResponseSchema

export type ReceptionVisit = z.infer<typeof receptionVisitSchema>
export type ReceptionVisitListItem = z.infer<typeof receptionVisitListItemSchema>
export type VisitListResult = z.infer<typeof visitListResponseSchema>
export type Lecture = z.infer<typeof lectureSchema>
export type UnifiedAttendanceData = z.infer<typeof unifiedAttendanceDataSchema>
export type CheckVisitInput = z.infer<typeof checkVisitPayloadSchema>
export type ManualVisitInput = z.infer<typeof manualVisitPayloadSchema>
export type FeeDecisionInput = z.infer<typeof feeDecisionPayloadSchema>
