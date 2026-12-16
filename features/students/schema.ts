import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

export const STUDENT_STATUSES = ["active", "inactive", "archived"] as const
export const GENDERS = ["male", "female", "other", "unspecified"] as const
export const VERIFICATION_STATUSES = ["pending", "verified", "rejected"] as const
export const STUDENT_DEFAULT_PAGE_LIMIT = 20
export const STUDENT_MAX_PAGE_LIMIT = 100

const uuid = z.string().uuid()
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional()
const email = z.string().trim().email().nullable().optional()
const dateOfBirth = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((value) => value <= new Date().toISOString().slice(0, 10), "Date of birth cannot be in the future").nullable().optional()

export const guardianSchema = z.object({
  name: z.string().trim().min(1).max(200), relationship: z.string().trim().min(1).max(80),
  phone: nullableText(40), email: z.string().trim().email().nullable().optional(), occupation: nullableText(120), is_primary: z.boolean().optional(),
}).strict()
export const educationSchema = z.object({ school_name: nullableText(240), board: nullableText(120), qualification: nullableText(120), passing_year: z.number().int().min(1900).max(2200).nullable().optional(), percentage: z.number().min(0).max(100).nullable().optional() }).strict()
export const studentSchema = z.object({
  id: uuid, institute_id: uuid, auth_id: uuid.nullable(), student_code: z.string(), first_name: z.string(), last_name: z.string().nullable(), date_of_birth: z.string().nullable(), gender: z.enum(GENDERS).nullable(), email: z.string().nullable(), phone: z.string().nullable(), photo_url: z.string().nullable(), blood_group: z.string().nullable(), address: z.string().nullable(), city: z.string().nullable(), state: z.string().nullable(), postal_code: z.string().nullable(), guardian_details: z.array(guardianSchema), education_details: educationSchema, notification_preferences: z.record(z.string(), z.boolean()), notes: z.string().nullable(), status: z.enum(STUDENT_STATUSES), created_by: uuid.nullable(), created_at: z.string(), updated_at: z.string(),
}).passthrough()
export const documentSchema = z.object({
  id: uuid, institute_id: uuid, student_id: uuid, file_id: uuid, document_type: z.string(), name: z.string(), description: z.string().nullable(), verification_status: z.enum(VERIFICATION_STATUSES), verified_by: uuid.nullable(), verified_at: z.string().nullable(), uploaded_by: uuid.nullable(), created_at: z.string(), updated_at: z.string(),
}).passthrough()
export const listStudentsParamsSchema = z.object({ search: z.string().trim().max(120).optional(), status: z.enum(STUDENT_STATUSES).optional(), email: z.string().trim().email().optional(), phone: z.string().trim().max(40).optional(), limit: z.number().int().min(1).max(STUDENT_MAX_PAGE_LIMIT).optional(), offset: z.number().int().min(0).optional() }).strict()
export const studentListResponseSchema = z.object({ data: z.object({ students: z.array(studentSchema) }), pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }) })
export const studentResponseSchema = apiDataEnvelopeSchema(z.object({ student: studentSchema }))
const overviewEnrollmentSummarySchema = z.object({ total: z.number().int().nonnegative(), active: z.number().int().nonnegative(), on_hold: z.number().int().nonnegative(), completed: z.number().int().nonnegative(), cancelled: z.number().int().nonnegative() })
const overviewFinancialSummarySchema = z.object({ currency: z.string(), agreement_count: z.number().int().nonnegative(), base_amount: z.coerce.number().nonnegative(), discount_amount: z.coerce.number().nonnegative(), scholarship_amount: z.coerce.number().nonnegative(), additional_charges_amount: z.coerce.number().nonnegative(), agreed_amount: z.coerce.number().nonnegative(), effective_adjustment_amount: z.coerce.number(), effective_amount: z.coerce.number().nonnegative(), paid_amount: z.coerce.number().nonnegative(), outstanding_balance: z.coerce.number().nonnegative(), overdue_amount: z.coerce.number().nonnegative(), unallocated_credit: z.coerce.number().nonnegative(), next_due_date: z.string().nullable() }).transform((value) => ({ ...value, total_original_fee: value.base_amount, total_discount_amount: value.discount_amount, total_scholarship_amount: value.scholarship_amount, total_additional_charges: value.additional_charges_amount, total_agreed_fee: value.agreed_amount, total_adjustment_net: value.effective_adjustment_amount, total_effective_fee: value.effective_amount, total_paid_amount: value.paid_amount, total_refunded_amount: 0, total_outstanding_balance: value.outstanding_balance, total_overdue_amount: value.overdue_amount, total_unallocated_credit: value.unallocated_credit })).nullable()
const overviewDocumentSummarySchema = z.object({ total: z.number().int().nonnegative(), pending: z.number().int().nonnegative(), verified: z.number().int().nonnegative(), rejected: z.number().int().nonnegative() }).nullable()
const overviewEnquirySchema = z.object({ id: uuid, enquiry_code: z.string(), branch_id: uuid.nullable(), source: z.string(), status: z.string(), converted_at: z.string().nullable(), created_at: z.string() }).passthrough()
export const studentOverviewSchema = z.object({ student: studentSchema, enrollment_summary: overviewEnrollmentSummarySchema.nullable(), financial_summary: overviewFinancialSummarySchema, document_summary: overviewDocumentSummarySchema, enquiries: z.array(overviewEnquirySchema).nullable() })
export const studentOverviewResponseSchema = apiDataEnvelopeSchema(studentOverviewSchema)
export const documentsResponseSchema = apiDataEnvelopeSchema(z.object({ documents: z.array(documentSchema) }))
export const documentResponseSchema = apiDataEnvelopeSchema(z.object({ document: documentSchema }))

const studentFields = { first_name: z.string().trim().min(1).max(200), last_name: nullableText(200), date_of_birth: dateOfBirth, gender: z.enum(GENDERS).nullable().optional(), email, phone: nullableText(40), photo_url: nullableText(2048), blood_group: nullableText(20), address: nullableText(500), city: nullableText(120), state: nullableText(120), postal_code: nullableText(30), guardian_details: z.array(guardianSchema).max(10).optional(), education_details: educationSchema.optional(), notification_preferences: z.record(z.string(), z.boolean()).optional(), notes: nullableText(4000) }
export const createStudentPayloadSchema = z.object(studentFields).strict().superRefine((value, ctx) => { const primaries = (value.guardian_details ?? []).filter((g) => g.is_primary); if (primaries.length > 1) ctx.addIssue({ code: "custom", path: ["guardian_details"], message: "Select at most one primary guardian" }) })
const validateGuardians = (value: { guardian_details?: Array<{ is_primary?: boolean }> }, ctx: z.RefinementCtx) => { const primaries = (value.guardian_details ?? []).filter((g) => g.is_primary); if (primaries.length > 1) ctx.addIssue({ code: "custom", path: ["guardian_details"], message: "Select at most one primary guardian" }) }
export const updateStudentPayloadSchema = z.object(studentFields).partial().extend({ status: z.enum(STUDENT_STATUSES).optional() }).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required").superRefine(validateGuardians)
export const importPayloadSchema = z.object({ rows: z.array(createStudentPayloadSchema).min(1).max(1000) }).strict()
export const createDocumentPayloadSchema = z.object({ file: z.object({ storage_provider: z.string().trim().min(1).max(80), storage_key: z.string().trim().min(1).max(1024), original_filename: z.string().trim().min(1).max(255), mime_type: z.string().trim().min(1).max(160), size_bytes: z.number().int().nonnegative(), checksum: nullableText(256) }).strict(), document_type: z.string().trim().min(1).max(80), name: z.string().trim().min(1).max(200), description: nullableText(2000) }).strict()
export const verifyDocumentPayloadSchema = z.object({ verification_status: z.enum(["verified", "rejected"]) }).strict()
export const importResponseSchema = z.object({ data: z.object({ created: z.number().int().nonnegative(), students: z.array(studentSchema) }) })

export type StudentInput = z.infer<typeof createStudentPayloadSchema>
export type StudentUpdateInput = z.infer<typeof updateStudentPayloadSchema>
