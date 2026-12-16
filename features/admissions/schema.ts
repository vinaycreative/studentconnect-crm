import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

export const ENROLLMENT_STATUSES = ["active", "on_hold", "completed", "cancelled"] as const
const uuid = z.string().uuid()
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
const money = z.number().finite().min(0).multipleOf(0.01)

export const enrollmentSchema = z.object({
  id: uuid, institute_id: uuid, student_id: uuid, course_id: uuid, branch_id: uuid,
  session_id: uuid.nullable(), enquiry_id: uuid.nullable(), enrollment_code: z.string(),
  admission_date: z.string(), start_date: z.string().nullable(), expected_end_date: z.string().nullable(),
  completed_at: z.string().nullable(), cancelled_at: z.string().nullable(), cancellation_reason: z.string().nullable(),
  status: z.enum(ENROLLMENT_STATUSES), notes: z.string().nullable(), admitted_by: uuid.nullable(),
  idempotency_key: z.string(), created_at: z.string(), updated_at: z.string(),
}).passthrough()

export const feeAgreementSchema = z.object({
  id: uuid, currency: z.string(), base_amount: z.coerce.number(), discount_type: z.enum(["fixed", "percentage"]).nullable(),
  discount_value: z.coerce.number(), discount_amount: z.coerce.number(), scholarship_amount: z.coerce.number(),
  additional_charges: z.unknown(), agreed_amount: z.coerce.number(), agreed_by: uuid.nullable(), agreed_at: z.string().nullable(),
}).passthrough()
export const installmentSchema = z.object({ id: uuid, installment_number: z.number().int(), name: z.string().nullable(), amount: z.coerce.number(), due_date: z.string(), superseded_at: z.string().nullable() }).passthrough()
export const batchAssignmentSchema = z.object({ id: uuid, batch_id: uuid, roll_number: z.string().nullable(), start_date: z.string(), end_date: z.string().nullable(), change_reason: z.string().nullable(), assigned_by: uuid.nullable(), created_at: z.string() }).passthrough()
export const batchAssignmentResponseSchema = z.object({ data: z.object({ assignment: batchAssignmentSchema, enrollment_id: uuid }) })
export const batchAssignmentInputSchema = z.object({ batch_id: uuid, start_date: dateOnly.optional(), roll_number: z.string().trim().max(80).nullable().optional(), change_reason: z.string().trim().max(500).nullable().optional(), branch_id: uuid.nullable().optional() }).strict()
export const enrollmentStatusSchema = z.object({ status: z.enum(ENROLLMENT_STATUSES), effective_date: dateOnly.optional(), cancellation_reason: z.string().trim().max(500).nullable().optional() }).strict().superRefine((value, ctx) => { if (value.status === "cancelled" && !value.cancellation_reason?.trim()) ctx.addIssue({ code: "custom", path: ["cancellation_reason"], message: "Cancellation reason is required" }) })
export const enrollmentStatusResponseSchema = apiDataEnvelopeSchema(z.object({ enrollment: enrollmentSchema }))
export const enrollmentDetailSchema = enrollmentSchema.extend({ fee_agreement: feeAgreementSchema.nullable(), installments: z.array(installmentSchema), batch_assignments: z.array(batchAssignmentSchema) })
export const enrollmentListResponseSchema = z.object({ data: z.object({ enrollments: z.array(enrollmentSchema) }), pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }) })
export const enrollmentDetailResponseSchema = apiDataEnvelopeSchema(z.object({ enrollment: enrollmentDetailSchema }))

const guardianInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  relationship: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  occupation: z.string().trim().max(120).nullable().optional(),
  is_primary: z.boolean().default(false),
}).strict()
const educationInputSchema = z.object({
  school_name: z.string().trim().max(240).nullable().optional(),
  board: z.string().trim().max(120).nullable().optional(),
  qualification: z.string().trim().max(120).nullable().optional(),
  passing_year: z.number().int().min(1900).max(2200).nullable().optional(),
  percentage: z.number().min(0).max(100).nullable().optional(),
}).strict()
const studentInputSchema = z.object({
  first_name: z.string().trim().min(1).max(200), last_name: z.string().trim().max(200).nullable().optional(), date_of_birth: dateOnly.nullable().optional(),
  gender: z.enum(["male", "female", "other", "unspecified"]).nullable().optional(), email: z.string().email().nullable().optional(), phone: z.string().trim().max(40).nullable().optional(),
  photo_url: z.string().url().max(2048).nullable().optional(), blood_group: z.string().trim().max(20).nullable().optional(), address: z.string().trim().max(500).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(), state: z.string().trim().max(120).nullable().optional(), postal_code: z.string().trim().max(30).nullable().optional(),
  guardian_details: z.array(guardianInputSchema).max(10).default([]), education_details: educationInputSchema.default({}), notification_preferences: z.record(z.string(), z.boolean()).default({}), notes: z.string().trim().max(4000).nullable().optional(),
}).strict()
const additionalChargeSchema = z.object({ name: z.string().trim().min(1).max(120), amount: z.number().positive().multipleOf(0.01) }).strict()
const installmentInputSchema = z.object({ amount: z.number().positive().multipleOf(0.01), due_date: dateOnly, name: z.string().trim().min(1).max(120).optional() }).strict()
export const createAdmissionPayloadSchema = z.object({
  course_id: uuid, branch_id: uuid, session_id: uuid.nullable().optional(), enquiry_id: uuid.nullable().optional(), student_id: uuid.nullable().optional(), student: studentInputSchema.optional(),
  admission_date: dateOnly.optional(), start_date: dateOnly.nullable().optional(), expected_end_date: dateOnly.nullable().optional(), notes: z.string().trim().max(4000).nullable().optional(), idempotency_key: z.string().trim().min(8).max(160),
  discount_type: z.enum(["fixed", "percentage"]).nullable().optional(), discount_value: money.default(0), scholarship_amount: money.default(0), additional_charges: z.array(additionalChargeSchema).default([]), installments: z.array(installmentInputSchema).min(1).optional(), batch_id: uuid.nullable().optional(), roll_number: z.string().trim().max(80).nullable().optional(),
}).strict().superRefine((value, ctx) => {
  if (!value.student_id && !value.enquiry_id && !value.student) ctx.addIssue({ code: "custom", path: ["student"], message: "Select an existing student or enter new student details" })
  if (value.start_date && value.expected_end_date && value.expected_end_date < value.start_date) ctx.addIssue({ code: "custom", path: ["expected_end_date"], message: "Expected end date cannot precede start date" })
  if (!value.discount_type && value.discount_value > 0) ctx.addIssue({ code: "custom", path: ["discount_type"], message: "Choose a discount type when entering a discount" })
  if (value.discount_type === "percentage" && value.discount_value > 100) ctx.addIssue({ code: "custom", path: ["discount_value"], message: "Percentage discount cannot exceed 100" })
  if (value.admission_date && value.installments) value.installments.forEach((item, index) => { if (item.due_date < value.admission_date!) ctx.addIssue({ code: "custom", path: ["installments", index, "due_date"], message: "Installment due date cannot precede admission date" }) })
})
export const listEnrollmentsParamsSchema = z.object({ student_id: uuid.optional(), course_id: uuid.optional(), branch_id: uuid.optional(), session_id: uuid.optional(), status: z.enum(ENROLLMENT_STATUSES).optional(), limit: z.number().int().min(1).max(100).optional(), offset: z.number().int().min(0).optional() }).strict()
export type CreateAdmissionInput = z.infer<typeof createAdmissionPayloadSchema>
