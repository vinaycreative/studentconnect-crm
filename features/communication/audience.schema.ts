import { z } from "zod"

import {
  communicationChannelSchema,
  communicationRecipientCategorySchema,
  communicationUuidSchema,
} from "./communication.schema"

export const ANNOUNCEMENT_AUDIENCE_TYPES = [
  "all_students",
  "all_staff",
  "all_members",
  "branch_students",
  "branch_staff",
  "course",
  "batch",
  "student",
  "member",
] as const

export const MANUAL_AUDIENCE_TYPES = [
  "all_students",
  "all_staff",
  "all_members",
  "all_enquiries",
  "branch_students",
  "branch_staff",
  "branch_enquiries",
  "course",
  "batch",
  "student",
  "member",
  "enquiry",
] as const

export const MAX_AUDIENCE_TARGETS = 100

const EXPECTED_REF_FIELD: Record<
  (typeof MANUAL_AUDIENCE_TYPES)[number],
  "branch_id" | "course_id" | "batch_id" | "student_id" | "member_id" | "enquiry_id" | null
> = {
  all_students: null,
  all_staff: null,
  all_members: null,
  all_enquiries: null,
  branch_students: "branch_id",
  branch_staff: "branch_id",
  branch_enquiries: "branch_id",
  course: "course_id",
  batch: "batch_id",
  student: "student_id",
  member: "member_id",
  enquiry: "enquiry_id",
}

const REF_FIELDS = [
  "branch_id",
  "course_id",
  "batch_id",
  "student_id",
  "member_id",
  "enquiry_id",
] as const

export const audienceTargetSchema = z
  .object({
    audience_type: z.enum(MANUAL_AUDIENCE_TYPES),
    branch_id: communicationUuidSchema.nullable().optional(),
    course_id: communicationUuidSchema.nullable().optional(),
    batch_id: communicationUuidSchema.nullable().optional(),
    student_id: communicationUuidSchema.nullable().optional(),
    member_id: communicationUuidSchema.nullable().optional(),
    enquiry_id: communicationUuidSchema.nullable().optional(),
  })
  .strict()
  .superRefine((target, ctx) => {
    const populated = REF_FIELDS.filter(
      (key) => target[key] !== null && target[key] !== undefined
    )
    const needed = EXPECTED_REF_FIELD[target.audience_type]
    if (needed === null && populated.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `${target.audience_type} must not include reference IDs.`,
      })
    } else if (
      needed !== null &&
      (populated.length !== 1 || populated[0] !== needed)
    ) {
      ctx.addIssue({
        code: "custom",
        message: `${target.audience_type} requires only ${needed}.`,
      })
    }
  })

export const announcementAudienceTypeSchema = z.enum(ANNOUNCEMENT_AUDIENCE_TYPES)

export const audiencePreviewPayloadSchema = z
  .object({
    targets: z.array(audienceTargetSchema).min(1).max(MAX_AUDIENCE_TARGETS),
    recipient_categories: z
      .array(z.enum(["student", "member", "guardian"]))
      .min(1)
      .max(3)
      .refine((items) => items.length === new Set(items).size, {
        message: "Duplicate recipient categories are not allowed.",
      }),
    channels: z
      .array(communicationChannelSchema)
      .min(1)
      .max(4)
      .refine((items) => items.length === new Set(items).size, {
        message: "Duplicate channels are not allowed.",
      }),
  })
  .strict()

export const channelResolutionSummarySchema = z.object({
  eligible: z.number().int().min(0),
  deferred: z.number().int().min(0).default(0),
  suppressed: z.number().int().min(0),
  invalid: z.number().int().min(0),
})

export const audiencePreviewResponseSchema = z.object({
  semantics: z.string(),
  recipient_count: z.number().int().min(0),
  student_count: z.number().int().min(0),
  member_count: z.number().int().min(0),
  guardian_count: z.number().int().min(0),
  eligible_count: z.number().int().min(0),
  eligible_in_app_count: z.number().int().min(0),
  suppressed_count: z.number().int().min(0),
  invalid_count: z.number().int().min(0),
  channel_summary: z.record(z.string(), channelResolutionSummarySchema).default({}),
  exclusion_reasons: z.record(z.string(), z.number().int().min(0)).default({}),
  informational_only: z.boolean(),
})

export const audienceContextCategorySchema = communicationRecipientCategorySchema
