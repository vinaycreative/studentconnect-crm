import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

export const ENQUIRY_STATUSES = [
  "new", "contacted", "interested", "follow_up", "converted", "lost",
] as const
export const ENQUIRY_SOURCES = [
  "walk_in", "website", "phone", "referral", "social_media", "other",
] as const
export const FOLLOWUP_STATUSES = ["pending", "completed", "cancelled"] as const
export const INTERACTION_TYPES = ["call", "meeting", "email", "message", "note", "other"] as const
export const ENQUIRY_DEFAULT_PAGE_LIMIT = 20
export const ENQUIRY_MAX_PAGE_LIMIT = 100

const uuid = z.string().uuid()
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional()
export const websiteAttributionSchema = z.object({
  hostname: z.string().max(300).nullable().optional(),
  landing_path: z.string().max(1000).nullable().optional(),
  referrer: z.string().max(2000).nullable().optional(),
  utm_source: z.string().max(200).nullable().optional(),
  utm_medium: z.string().max(200).nullable().optional(),
  utm_campaign: z.string().max(200).nullable().optional(),
  utm_content: z.string().max(200).nullable().optional(),
  utm_term: z.string().max(200).nullable().optional(),
}).passthrough()

export const enquirySchema = z.object({
  id: uuid, institute_id: uuid, branch_id: uuid.nullable(), student_id: uuid.nullable(),
  enquiry_code: z.string(), student_name: z.string(), email: z.string().nullable(), phone: z.string().nullable(),
  guardian_name: z.string().nullable(), guardian_phone: z.string().nullable(), source: z.enum(ENQUIRY_SOURCES),
  source_details: z.record(z.string(), z.unknown()), assigned_member_id: uuid.nullable(), message: z.string().nullable(),
  status: z.enum(ENQUIRY_STATUSES), lost_reason: z.string().nullable(), converted_at: z.string().nullable(),
  created_by: uuid.nullable(), created_at: z.string(), updated_at: z.string(), course_ids: z.array(uuid),
  website_attribution: websiteAttributionSchema.nullable().optional(),
})

export const followupSchema = z.object({
  id: uuid, institute_id: uuid, enquiry_id: uuid, member_id: uuid,
  interaction_type: z.enum(INTERACTION_TYPES), notes: z.string().nullable(), outcome: z.string().nullable(),
  followup_at: z.string().nullable(), completed_at: z.string().nullable(), status: z.enum(FOLLOWUP_STATUSES),
  created_at: z.string(), updated_at: z.string(),
})

const enquiryListItemSchema = z.object({ enquiries: z.array(enquirySchema) })
const paginationSchema = z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() })
export const enquiriesListResponseSchema = z.object({ data: enquiryListItemSchema, pagination: paginationSchema })
export const enquiryResponseSchema = apiDataEnvelopeSchema(z.object({ enquiry: enquirySchema }))
export const followupsResponseSchema = apiDataEnvelopeSchema(z.object({ followups: z.array(followupSchema) }))
export const followupResponseSchema = apiDataEnvelopeSchema(z.object({ followup: followupSchema }))

export const listEnquiriesParamsSchema = z.object({
  search: z.string().trim().max(120).optional(), status: z.enum(ENQUIRY_STATUSES).optional(),
  branch_id: uuid.optional(), assigned_member_id: uuid.optional(), source: z.enum(ENQUIRY_SOURCES).optional(),
  limit: z.number().int().min(1).max(ENQUIRY_MAX_PAGE_LIMIT).optional(), offset: z.number().int().min(0).optional(),
}).strict()

const courseIds = z.array(uuid).max(50).refine((ids) => new Set(ids).size === ids.length, "Course interests must be unique")
export const createEnquiryPayloadSchema = z.object({
  student_name: z.string().trim().min(1).max(200), email: nullableText(320), phone: nullableText(40),
  guardian_name: nullableText(200), guardian_phone: nullableText(40), source: z.enum(ENQUIRY_SOURCES).default("other"),
  source_details: z.record(z.string(), z.unknown()).default({}), branch_id: uuid.nullable().optional(),
  assigned_member_id: uuid.nullable().optional(), message: nullableText(4000), course_ids: courseIds.default([]),
}).strict().superRefine((value, ctx) => {
  if (!value.email?.trim() && !value.phone?.trim() && !value.guardian_phone?.trim()) {
    ctx.addIssue({ code: "custom", path: ["phone"], message: "At least one email, phone, or guardian phone is required" })
  }
})

export const updateEnquiryPayloadSchema = z.object({
  student_name: z.string().trim().min(1).max(200).optional(), email: nullableText(320), phone: nullableText(40),
  guardian_name: nullableText(200), guardian_phone: nullableText(40), source: z.enum(ENQUIRY_SOURCES).optional(),
  source_details: z.record(z.string(), z.unknown()).optional(), branch_id: uuid.optional(), assigned_member_id: uuid.optional(),
  message: nullableText(4000), status: z.enum(ENQUIRY_STATUSES).optional(), lost_reason: nullableText(2000), course_ids: courseIds.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required")

const timestamp = z.string().datetime({ offset: true })
export const createFollowupPayloadSchema = z.object({
  member_id: uuid, interaction_type: z.enum(INTERACTION_TYPES), notes: nullableText(4000), outcome: nullableText(2000),
  followup_at: timestamp.nullable().optional(), completed_at: timestamp.nullable().optional(), status: z.enum(FOLLOWUP_STATUSES).default("pending"),
}).strict()
export const updateFollowupPayloadSchema = createFollowupPayloadSchema.partial().strict().refine((value) => Object.keys(value).length > 0, "At least one field is required")

export type EnquiryFormValues = {
  student_name: string; email: string; phone: string; guardian_name: string; guardian_phone: string;
  source: (typeof ENQUIRY_SOURCES)[number]; branch_id: string; assigned_member_id: string; message: string; status: (typeof ENQUIRY_STATUSES)[number]; lost_reason: string; course_ids: string[]
}
