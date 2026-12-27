import { z } from "zod"

import { audienceTargetSchema, MAX_AUDIENCE_TARGETS } from "./audience.schema"
import {
  communicationCategorySchema,
  communicationChannelSchema,
  communicationRecipientCategorySchema,
  communicationUuidSchema,
} from "./communication.schema"

export const COMMUNICATION_REQUEST_TYPES = ["individual", "bulk"] as const
export const COMMUNICATION_COMPOSITION_MODES = ["custom", "template"] as const

/**
 * Backend-authoritative variables resolved from database records.
 * Client-supplied overrides for these keys are stripped server-side.
 */
export const AUTHORITATIVE_TEMPLATE_VARIABLES = [
  "institute_name",
  "student_name",
  "guardian_name",
  "enquiry_name",
] as const

export const MAX_CUSTOM_TITLE_LENGTH = 200
export const MAX_CUSTOM_SUBJECT_LENGTH = 200
export const MAX_CUSTOM_CONTENT_LENGTH = 10_000

const NO_HEADER_INJECTION = /^[^\r\n\0]+$/
const UNSAFE_HTML_PATTERN =
  /<\s*(script|iframe|object|embed|style|form|input|button|link|meta)\b|\bon[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html/i
const TEMPLATE_KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{0,99}$/
const LANGUAGE_PATTERN = /^[a-z]{2}(-[A-Z]{2})?$/

export const communicationRequestTypeSchema = z.enum(COMMUNICATION_REQUEST_TYPES)
export const communicationCompositionModeSchema = z.enum(
  COMMUNICATION_COMPOSITION_MODES
)

export const customCompositionSchema = z
  .object({
    mode: z.literal("custom"),
    title: z
      .string()
      .trim()
      .min(1, "Enter a message title.")
      .max(MAX_CUSTOM_TITLE_LENGTH)
      .regex(NO_HEADER_INJECTION, "Title cannot contain line breaks."),
    subject: z
      .string()
      .trim()
      .min(1, "Enter an email subject.")
      .max(MAX_CUSTOM_SUBJECT_LENGTH)
      .regex(NO_HEADER_INJECTION, "Subject cannot contain line breaks.")
      .optional(),
    content: z
      .string()
      .trim()
      .min(1, "Enter message content.")
      .max(MAX_CUSTOM_CONTENT_LENGTH)
      .refine((v) => !UNSAFE_HTML_PATTERN.test(v), {
        message: "Unsafe HTML markup is not permitted.",
      }),
  })
  .strict()

export const templateCompositionSchema = z
  .object({
    mode: z.literal("template"),
    template_id: communicationUuidSchema.optional(),
    template_key: z.string().regex(TEMPLATE_KEY_PATTERN).optional(),
    language: z.string().regex(LANGUAGE_PATTERN).default("en"),
    variables: z
      .record(z.string(), z.union([z.string(), z.number()]))
      .default({}),
  })
  .strict()
  .refine((v) => Boolean(v.template_id || v.template_key), {
    message: "Select a compatible message template.",
  })

export const messageCompositionSchema = z.discriminatedUnion("mode", [
  customCompositionSchema,
  templateCompositionSchema,
])

export const communicationPreviewPayloadSchema = z
  .object({
    request_type: communicationRequestTypeSchema,
    category: communicationCategorySchema,
    channels: z
      .array(communicationChannelSchema)
      .min(1)
      .max(4)
      .refine((items) => items.length === new Set(items).size, {
        message: "Duplicate channels are not allowed.",
      }),
    recipient_categories: z
      .array(communicationRecipientCategorySchema)
      .min(1)
      .max(4)
      .refine((items) => items.length === new Set(items).size, {
        message: "Duplicate recipient categories are not allowed.",
      }),
    targets: z.array(audienceTargetSchema).min(1).max(MAX_AUDIENCE_TARGETS),
    composition: messageCompositionSchema,
    attachments: z.array(z.object({ file_id: communicationUuidSchema }).strict()).max(10).default([]),
  })
  .strict()
  .superRefine((payload, ctx) => {
    if (
      payload.composition.mode === "custom" &&
      (payload.channels.includes("sms") ||
        payload.channels.includes("whatsapp"))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["composition", "mode"],
        message:
          "Custom content is not permitted for SMS or WhatsApp; select an approved template.",
      })
    }
  })

export const smsSegmentEstimateSchema = z.object({
  encoding: z.enum(["GSM-7", "UNICODE"]),
  units: z.number().int().min(0),
  segments: z.number().int().min(0),
  singleSegmentLimit: z.number().int().min(1),
  concatSegmentLimit: z.number().int().min(1),
  hasExtendedGsmChars: z.boolean(),
  warnings: z.array(z.string()).default([]),
})

export const channelReadinessPreviewSchema = z.object({
  provider: z.record(z.string(), z.unknown()).nullable().default(null),
  subscription_entitlement: z
    .object({
      enabled: z.boolean(),
      provider_ownership_model: z.string().nullable().default(null),
      unavailable_reason: z.string().nullable().default(null),
    })
    .nullable()
    .default(null),
  sender: z.record(z.string(), z.unknown()).nullable().default(null),
  template: z.record(z.string(), z.unknown()).nullable().default(null),
  sample_rendered: z.record(z.string(), z.unknown()).nullable().default(null),
  sms_estimate: smsSegmentEstimateSchema.optional(),
})

export const sampleRecipientPreviewSchema = z.object({
  recipient_type: communicationRecipientCategorySchema,
  destination_masked: z.string().nullable().default(null),
  eligibility_status: z.string(),
  eligibility_reason: z.string().nullable().default(null),
})

export const communicationPreviewResponseSchema = z.object({
  request_type: communicationRequestTypeSchema,
  category: communicationCategorySchema,
  channels: z.array(communicationChannelSchema),
  composition_mode: communicationCompositionModeSchema,
  recipient_count: z.number().int().min(0),
  student_count: z.number().int().min(0).default(0),
  member_count: z.number().int().min(0).default(0),
  guardian_count: z.number().int().min(0).default(0),
  enquiry_count: z.number().int().min(0).default(0),
  eligible_count: z.number().int().min(0),
  eligible_in_app_count: z.number().int().min(0).default(0),
  deferred_count: z.number().int().min(0).default(0),
  suppressed_count: z.number().int().min(0).default(0),
  invalid_count: z.number().int().min(0).default(0),
  channel_summary: z
    .record(
      z.string(),
      z.object({
        eligible: z.number().int().min(0),
        deferred: z.number().int().min(0).default(0),
        suppressed: z.number().int().min(0),
        invalid: z.number().int().min(0),
      })
    )
    .default({}),
  exclusion_reasons: z.record(z.string(), z.number().int().min(0)).default({}),
  channel_readiness: z
    .record(z.string(), channelReadinessPreviewSchema)
    .default({}),
  sample_recipients: z.array(sampleRecipientPreviewSchema).default([]),
  informational_only: z.boolean(),
  external_delivery_enabled: z.boolean(),
})
