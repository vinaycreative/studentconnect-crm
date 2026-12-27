import { z } from "zod"

import { ANNOUNCEMENT_AUDIENCE_TYPES } from "./audience.schema"
import {
  announcementStatusSchema,
  communicationChannelSchema,
  communicationUuidSchema,
} from "./communication.schema"

export const ANNOUNCEMENT_PRIORITIES = ["normal", "important"] as const
export const ANNOUNCEMENT_RECIPIENT_CATEGORIES = [
  "student",
  "member",
  "guardian",
] as const
export const MAX_ANNOUNCEMENT_TITLE_LENGTH = 200
export const MAX_ANNOUNCEMENT_CONTENT_LENGTH = 10_000
export const MAX_ANNOUNCEMENT_TARGETS = 100

const EXPECTED_REF: Record<
  (typeof ANNOUNCEMENT_AUDIENCE_TYPES)[number],
  "branch_id" | "course_id" | "batch_id" | "student_id" | "member_id" | null
> = {
  all_students: null,
  all_staff: null,
  all_members: null,
  branch_students: "branch_id",
  branch_staff: "branch_id",
  course: "course_id",
  batch: "batch_id",
  student: "student_id",
  member: "member_id",
}

const REF_KEYS = [
  "branch_id",
  "course_id",
  "batch_id",
  "student_id",
  "member_id",
] as const

export const announcementPrioritySchema = z.enum(ANNOUNCEMENT_PRIORITIES)

export const announcementTargetSchema = z
  .object({
    audience_type: z.enum(ANNOUNCEMENT_AUDIENCE_TYPES),
    branch_id: communicationUuidSchema.nullable().optional(),
    course_id: communicationUuidSchema.nullable().optional(),
    batch_id: communicationUuidSchema.nullable().optional(),
    student_id: communicationUuidSchema.nullable().optional(),
    member_id: communicationUuidSchema.nullable().optional(),
  })
  .strict()
  .superRefine((target, ctx) => {
    const populated = REF_KEYS.filter(
      (key) => target[key] !== null && target[key] !== undefined
    )
    const needed = EXPECTED_REF[target.audience_type]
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

const unique = <T,>(items: T[]) => items.length === new Set(items).size

const channelsSchema = z
  .array(communicationChannelSchema)
  .min(1)
  .max(4)
  .refine(unique, "Duplicate channels are not allowed.")

const categoriesSchema = z
  .array(z.enum(ANNOUNCEMENT_RECIPIENT_CATEGORIES))
  .min(1)
  .max(3)
  .refine(unique, "Duplicate recipient categories are not allowed.")

const attachmentsSchema = z
  .array(z.object({ file_id: communicationUuidSchema }).strict())
  .max(10)
  .refine(
    (items) => unique(items.map((item) => item.file_id)),
    "Duplicate attachment file IDs are not allowed."
  )

export const announcementAttachmentRecordSchema = z
  .object({
    file_id: communicationUuidSchema,
    original_filename: z.string(),
    mime_type: z.string(),
    size_bytes: z.number().int().min(0),
  })
  .passthrough()

export const announcementRecordSchema = z
  .object({
    id: communicationUuidSchema,
    institute_id: communicationUuidSchema,
    title: z.string(),
    content: z.string(),
    priority: announcementPrioritySchema,
    status: announcementStatusSchema,
    channels: z.array(communicationChannelSchema).default(["in_app"]),
    recipient_categories: z
      .array(z.enum(ANNOUNCEMENT_RECIPIENT_CATEGORIES))
      .default(["student", "member"]),
    attachments: z.array(announcementAttachmentRecordSchema).default([]),
    revision: z.number().int().min(1).default(1),
    scheduled_at: z.string().nullable().optional(),
    published_at: z.string().nullable().optional(),
    expires_at: z.string().nullable().optional(),
    withdrawn_at: z.string().nullable().optional(),
    withdrawal_reason: z.string().nullable().optional(),
    archived_at: z.string().nullable().optional(),
    corrected_from_announcement_id: communicationUuidSchema
      .nullable()
      .optional(),
    target_summary: z
      .object({
        count: z.number().int().min(0),
        audience_types: z.array(z.string()).default([]),
      })
      .optional(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .passthrough()

export const announcementDetailSchema = announcementRecordSchema.extend({
  targets: z.array(z.record(z.string(), z.unknown())).default([]),
  publication_request: z.record(z.string(), z.unknown()).nullable().default(null),
})

export const listAnnouncementsQuerySchema = z.object({
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).max(100_000).optional(),
  status: announcementStatusSchema.optional(),
  include_archived: z.enum(["true", "false"]).optional(),
  priority: announcementPrioritySchema.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
})

export const listAnnouncementsResponseSchema = z.object({
  announcements: z.array(announcementRecordSchema),
  pagination: z.object({
    limit: z.number().int().positive(),
    offset: z.number().int().min(0),
    total: z.number().int().min(0),
    has_more: z.boolean().default(false),
  }),
})

export const createAnnouncementPayloadSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_TITLE_LENGTH),
    content: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_CONTENT_LENGTH),
    priority: announcementPrioritySchema.default("normal"),
    channels: channelsSchema.default(["in_app"]),
    recipient_categories: categoriesSchema.default(["student", "member"]),
    attachments: attachmentsSchema.default([]),
    targets: z.array(announcementTargetSchema).max(MAX_ANNOUNCEMENT_TARGETS).default([]),
    expires_at: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()

export const updateAnnouncementPayloadSchema = z
  .object({
    expected_revision: z.number().int().positive(),
    title: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_TITLE_LENGTH).optional(),
    content: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_CONTENT_LENGTH).optional(),
    priority: announcementPrioritySchema.optional(),
    channels: channelsSchema.optional(),
    recipient_categories: categoriesSchema.optional(),
    attachments: attachmentsSchema.optional(),
    targets: z.array(announcementTargetSchema).max(MAX_ANNOUNCEMENT_TARGETS).optional(),
    expires_at: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).some((key) => key !== "expected_revision"),
    { message: "Provide at least one updatable field." }
  )

export const scheduleAnnouncementPayloadSchema = z
  .object({
    expected_revision: z.number().int().positive().optional(),
    scheduled_at: z.string().datetime({ offset: true }),
  })
  .strict()

export const cancelAnnouncementSchedulePayloadSchema = z
  .object({
    expected_revision: z.number().int().positive().optional(),
  })
  .strict()

export const withdrawAnnouncementPayloadSchema = z
  .object({
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()

export const correctAnnouncementPayloadSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_TITLE_LENGTH).optional(),
    content: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_CONTENT_LENGTH).optional(),
    priority: announcementPrioritySchema.optional(),
    channels: channelsSchema.optional(),
    recipient_categories: categoriesSchema.optional(),
    attachments: attachmentsSchema.optional(),
    targets: z.array(announcementTargetSchema).max(MAX_ANNOUNCEMENT_TARGETS).optional(),
    expires_at: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()

export const publishAnnouncementPayloadSchema = z
  .object({
    idempotency_key: z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/)
      .optional(),
  })
  .strict()
