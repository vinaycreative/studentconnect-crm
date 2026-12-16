import { z } from "zod"

const uuid = z.string().uuid()
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
const money = z.number().finite().min(0).multipleOf(0.01)

export const DRAFT_ENTRY_TYPES = ["direct", "enquiry", "existing_student"] as const
export const DRAFT_STATUSES = ["draft", "completed", "discarded"] as const

const draftGuardianSchema = z.object({
  name: z.string().trim().max(200).nullable().optional(),
  relationship: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  occupation: z.string().trim().max(120).nullable().optional(),
  is_primary: z.boolean().default(false),
}).strict()

export const draftStudentPayloadSchema = z.object({
  first_name: z.string().trim().max(200).nullable().optional(),
  last_name: z.string().trim().max(200).nullable().optional(),
  date_of_birth: dateOnly.nullable().optional(),
  gender: z.enum(["male", "female", "other", "unspecified"]).nullable().optional(),
  email: z.string().email().nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  photo_url: z.string().url().max(2048).nullable().optional(),
  blood_group: z.string().trim().max(20).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  state: z.string().trim().max(120).nullable().optional(),
  postal_code: z.string().trim().max(30).nullable().optional(),
  guardian_details: z.array(draftGuardianSchema).max(10).nullable().optional(),
  education_details: z.record(z.string(), z.unknown()).nullable().optional(),
  notification_preferences: z.record(z.string(), z.boolean()).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
}).strict()

export const draftFeePayloadSchema = z.object({
  discount_type: z.enum(["fixed", "percentage"]).nullable().optional(),
  discount_value: money.nullable().optional(),
  scholarship_amount: money.nullable().optional(),
  additional_charges: z.array(z.object({ name: z.string().trim().max(120).nullable().optional(), amount: money.nullable().optional() }).strict()).max(50).nullable().optional(),
  installments: z.array(z.object({ amount: money.nullable().optional(), due_date: dateOnly.nullable().optional(), name: z.string().trim().max(120).nullable().optional() }).strict()).max(120).nullable().optional(),
  pricing_snapshot: z.object({ base_amount: money.nullable().optional(), agreed_amount: money.nullable().optional(), currency: z.string().trim().max(10).nullable().optional(), course_id: uuid.nullable().optional(), branch_id: uuid.nullable().optional() }).strict().nullable().optional(),
}).strict()

export const intendedPaymentPayloadSchema = z.object({
  collect_now: z.boolean().optional(), amount: z.number().positive().multipleOf(0.01).nullable().optional(),
  payment_method: z.enum(["cash", "upi", "bank_transfer", "cheque", "card", "other"]).nullable().optional(),
  payment_date: dateOnly.nullable().optional(), transaction_reference: z.string().trim().max(200).nullable().optional(), notes: z.string().trim().max(2000).nullable().optional(), branch_id: uuid.nullable().optional(), payment_details: z.record(z.string(), z.unknown()).nullable().optional(),
}).strict()

const commonDraft = {
  entry_type: z.enum(DRAFT_ENTRY_TYPES), branch_id: uuid.nullable().optional(), enquiry_id: uuid.nullable().optional(), student_id: uuid.nullable().optional(), course_id: uuid.nullable().optional(), session_id: uuid.nullable().optional(), batch_id: uuid.nullable().optional(), admission_date: dateOnly.nullable().optional(), start_date: dateOnly.nullable().optional(), expected_end_date: dateOnly.nullable().optional(), roll_number: z.string().trim().max(80).nullable().optional(), notes: z.string().trim().max(4000).nullable().optional(), student_payload: draftStudentPayloadSchema.nullable().optional(), fee_payload: draftFeePayloadSchema.nullable().optional(), intended_payment_payload: intendedPaymentPayloadSchema.nullable().optional(), current_step: z.number().int().min(1).max(3),
}

export const createDraftSchema = z.object({ ...commonDraft, entry_type: z.enum(DRAFT_ENTRY_TYPES).default("direct"), current_step: z.number().int().min(1).max(3).default(1), idempotency_key: z.string().trim().min(8).max(160).nullable().optional() }).strict()
export const updateDraftSchema = z.object({ ...commonDraft, expected_revision: z.number().int().min(1).optional() }).partial().strict().refine((value) => Object.keys(value).some((key) => key !== "expected_revision"), "At least one draft field is required")
export const discardDraftSchema = z.object({ reason: z.string().trim().max(500).nullable().optional(), expected_revision: z.number().int().min(1).optional() }).strict()
export const completeDraftSchema = z.object({ idempotency_key: z.string().trim().min(8).max(160), expected_revision: z.number().int().min(1).optional(), confirm_price_change: z.boolean().default(false), expected_base_amount: money.optional(), expected_agreed_amount: money.optional() }).strict()
export const listDraftsParamsSchema = z.object({ search: z.string().trim().max(120).optional(), status: z.enum(DRAFT_STATUSES).optional(), entry_type: z.enum(DRAFT_ENTRY_TYPES).optional(), branch_id: uuid.optional(), course_id: uuid.optional(), session_id: uuid.optional(), enquiry_id: uuid.optional(), student_id: uuid.optional(), current_step: z.number().int().min(1).max(3).optional(), created_by: uuid.optional(), limit: z.number().int().min(1).max(100).optional(), offset: z.number().int().min(0).optional() }).strict()

export const draftLiveStatusSchema = z.object({ current_base_amount: z.coerce.number().nullable(), observed_base_amount: z.coerce.number().nullable(), price_changed: z.boolean(), course_active: z.boolean().nullable(), branch_active: z.boolean().nullable(), batch_assignable: z.boolean().nullable() })
export const hydratedDraftSchema = z.object({ id: uuid, institute_id: uuid, branch_id: uuid.nullable(), entry_type: z.enum(DRAFT_ENTRY_TYPES), enquiry_id: uuid.nullable(), student_id: uuid.nullable(), course_id: uuid.nullable(), session_id: uuid.nullable(), batch_id: uuid.nullable(), admission_date: z.string().nullable(), start_date: z.string().nullable(), expected_end_date: z.string().nullable(), roll_number: z.string().nullable(), notes: z.string().nullable(), student_payload: z.record(z.string(), z.unknown()), fee_payload: z.record(z.string(), z.unknown()), intended_payment_payload: z.record(z.string(), z.unknown()), observed_base_amount: z.coerce.number().nullable(), current_step: z.number().int(), status: z.enum(DRAFT_STATUSES), revision: z.number().int(), idempotency_key: z.string().nullable(), completed_enrollment_id: uuid.nullable(), completed_student_id: uuid.nullable(), completed_fee_agreement_id: uuid.nullable(), completion_idempotency_key: z.string().nullable(), completed_by: uuid.nullable(), completed_at: z.string().nullable(), discarded_by: uuid.nullable(), discarded_at: z.string().nullable(), discard_reason: z.string().nullable(), created_by: uuid, updated_by: uuid, created_at: z.string(), updated_at: z.string(), branch: z.record(z.string(), z.unknown()).nullable().optional(), course: z.record(z.string(), z.unknown()).nullable().optional(), session: z.record(z.string(), z.unknown()).nullable().optional(), batch: z.record(z.string(), z.unknown()).nullable().optional(), student: z.record(z.string(), z.unknown()).nullable().optional(), enquiry: z.record(z.string(), z.unknown()).nullable().optional(), live_status: draftLiveStatusSchema.optional() }).passthrough()
export const draftResponseSchema = z.object({ data: z.object({ draft: hydratedDraftSchema }) })
export const draftListResponseSchema = z.object({ data: z.object({ drafts: z.array(hydratedDraftSchema) }), pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }) })
export const draftMutationResponseSchema = z.object({ data: z.object({ draft: hydratedDraftSchema }).passthrough() }).passthrough()
export const draftCompletionResponseSchema = z.object({ data: z.record(z.string(), z.unknown()) })

export type CreateDraftInput = z.infer<typeof createDraftSchema>
export type UpdateDraftInput = z.infer<typeof updateDraftSchema>
export type ListDraftsParams = z.infer<typeof listDraftsParamsSchema>
export type AdmissionDraft = z.infer<typeof hydratedDraftSchema>
