import { z } from "zod"

import { audienceTargetSchema, MAX_AUDIENCE_TARGETS } from "./audience.schema"
import {
  communicationCategorySchema,
  communicationChannelSchema,
  communicationRecipientCategorySchema,
  communicationRequestStatusSchema,
  communicationUuidSchema,
} from "./communication.schema"

export const COMMUNICATION_REQUEST_TYPES = ["individual", "bulk"] as const
export const COMMUNICATION_COMPOSITION_MODES = ["custom", "template"] as const

/**
 * Contextual source resource types documented in
 * `docs/api/communication-refinement-handoff.md` (COM-BE-35).
 * Prepared here for COM-FE-27 business-module integration.
 */
export const CONTEXTUAL_RESOURCE_TYPES = [
  "enquiry",
  "student",
  "fee_installment",
  "batch",
  "attendance_absence",
  "lecture",
  "holiday",
  "assignment",
  "examination",
  "published_result",
] as const

export const sourceReferenceSchema = z
  .object({
    resource_type: z.enum(CONTEXTUAL_RESOURCE_TYPES),
    resource_id: communicationUuidSchema,
  })
  .strict()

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

export const templateCompositionBaseSchema = z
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

export const templateCompositionSchema = templateCompositionBaseSchema.refine(
  (v) => Boolean(v.template_id || v.template_key),
  {
    message: "Select a compatible message template.",
  }
)

export const messageCompositionSchema = z.discriminatedUnion("mode", [
  customCompositionSchema,
  templateCompositionBaseSchema,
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
      .max(4)
      .default([])
      .refine((items) => items.length === new Set(items).size, {
        message: "Duplicate recipient categories are not allowed.",
      }),
    targets: z.array(audienceTargetSchema).max(MAX_AUDIENCE_TARGETS).default([]),
    source_reference: sourceReferenceSchema.optional(),
    composition: messageCompositionSchema,
    attachments: z.array(z.object({ file_id: communicationUuidSchema }).strict()).max(10).default([]),
  })
  .strict()
  .superRefine((payload, ctx) => {
    if (!payload.source_reference && payload.targets.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["targets"],
        message: "Select at least one audience target.",
      })
    }
    if (!payload.source_reference && payload.recipient_categories.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["recipient_categories"],
        message: "Select at least one recipient category.",
      })
    }
    if (
      payload.composition.mode === "template" &&
      !payload.source_reference &&
      !payload.composition.template_id &&
      !payload.composition.template_key
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["composition", "template_id"],
        message: "Select a compatible message template.",
      })
    }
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

const microPaiseStringSchema = z.string().regex(/^-?[0-9]+$/)

export const channelCostEstimateSchema = z.object({
  intended_recipient_count: z.number().int().min(0),
  eligible_recipient_count: z.number().int().min(0),
  excluded_recipient_count: z.number().int().min(0),
  estimated_logical_deliveries: z.number().int().min(0),
  estimated_billable_units: z.number().int().min(0).nullable(),
  billable_unit: z.string().nullable().optional(),
  pricing_available: z.boolean().nullable().default(null),
  unavailable_reason: z.string().nullable().optional(),
  price_id: z.string().nullable().optional(),
  price_version: z.number().int().nullable().optional(),
  destination_scope: z.string().nullable().optional(),
  currency: z.string().nullable().optional(),
  unit_price_micro_paise: microPaiseStringSchema.nullable().optional(),
  gross_estimated_cost_micro_paise: microPaiseStringSchema.nullable().optional(),
  estimated_after_allowance_micro_paise: microPaiseStringSchema
    .nullable()
    .optional(),
  allowance_units_applied: z.number().int().min(0).nullable().optional(),
  allowance_units_reserved: z.number().int().min(0).nullable().optional(),
  allowance_units_consumed: z.number().int().min(0).nullable().optional(),
  estimated_paid_units: z.number().int().min(0).nullable().optional(),
  provider_ownership_model: z.string().nullable().default(null),
  external_billing_responsibility: z.string().nullable().optional(),
  configured_allowance_limit: z.number().int().nullable().default(null),
  remaining_allowance: z.number().int().nullable().default(null),
  allowance_balance_available: z.boolean().default(false),
  estimate_is_final: z.boolean().default(false),
})

export const contextualResponseMetadataSchema = z.object({
  source_reference: sourceReferenceSchema,
  category: communicationCategorySchema,
  variables: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
})

export const communicationCostEstimateResponseSchema = z.object({
  estimate_at: z.string(),
  request_type: communicationRequestTypeSchema,
  context: contextualResponseMetadataSchema.nullable().optional(),
  channels: z.array(communicationChannelSchema),
  intended_recipient_count: z.number().int().min(0),
  eligible_in_app_recipient_count: z.number().int().min(0).default(0),
  excluded_recipient_count: z.number().int().min(0).default(0),
  channel_estimates: z
    .record(z.string(), channelCostEstimateSchema)
    .default({}),
  gross_estimated_cost_micro_paise: microPaiseStringSchema.nullable(),
  estimated_cost_after_allowance_micro_paise: microPaiseStringSchema.nullable(),
  available_prepaid_credit_micro_paise: microPaiseStringSchema
    .nullable()
    .default(null),
  estimated_credit_covered_micro_paise: microPaiseStringSchema
    .nullable()
    .default(null),
  estimated_unfunded_micro_paise: microPaiseStringSchema
    .nullable()
    .default(null),
  currency: z.string().default("INR"),
  estimate_is_final: z.boolean().default(false),
  actual_allowance_remaining_available: z.boolean().default(false),
  prepaid_credit_balance_available: z.boolean().default(false),
  limitations: z.array(z.string()).default([]),
  external_delivery_enabled: z.boolean().default(false),
})

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/

export const submitCommunicationRequestPayloadSchema =
  communicationPreviewPayloadSchema.safeExtend({
    idempotency_key: z.string().regex(IDEMPOTENCY_KEY_PATTERN),
    scheduled_at: z.string().datetime({ offset: true }).optional(),
    simulate_external: z.boolean().default(false),
    allow_partial_channels: z.boolean().default(false),
  })

export const submitCommunicationRequestResponseSchema = z.object({
  already_exists: z.boolean(),
  request_id: communicationUuidSchema,
  status: z.string(),
  recipient_count: z.number().int().min(0),
  outbox_event_id: communicationUuidSchema.nullable().optional(),
  external_simulation_only: z.boolean().default(false),
  external_delivery_enabled: z.boolean().default(false),
})

export const ALL_REQUEST_TYPES = [
  "announcement",
  "individual",
  "bulk",
  "automated",
  "reminder",
] as const

export const communicationRequestRecordSchema = z.object({
  id: communicationUuidSchema,
  institute_id: communicationUuidSchema,
  announcement_id: communicationUuidSchema.nullable().optional(),
  request_type: z.enum(ALL_REQUEST_TYPES),
  category: communicationCategorySchema,
  composition_mode: communicationCompositionModeSchema,
  status: communicationRequestStatusSchema,
  scheduled_at: z.string().nullable().optional(),
  schedule_revision: z.number().int().nullable().optional(),
  executed_at: z.string().nullable().optional(),
  deferred_until: z.string().nullable().optional(),
  title: z.string(),
  subject: z.string().nullable().optional(),
  channels: z.array(communicationChannelSchema).default([]),
  attachments: z.array(z.unknown()).default([]),
  template_id: communicationUuidSchema.nullable().optional(),
  template_key: z.string().nullable().optional(),
  template_language: z.string().nullable().optional(),
  template_version: z.number().int().nullable().optional(),
  recipient_count: z.number().int().min(0).default(0),
  student_count: z.number().int().min(0).default(0),
  member_count: z.number().int().min(0).default(0),
  guardian_count: z.number().int().min(0).default(0),
  eligible_in_app_count: z.number().int().min(0).default(0),
  deferred_count: z.number().int().min(0).default(0),
  suppressed_count: z.number().int().min(0).default(0),
  invalid_count: z.number().int().min(0).default(0),
  processed_count: z.number().int().min(0).default(0),
  failed_count: z.number().int().min(0).default(0),
  provider_summary: z.record(z.string(), z.unknown()).nullable().optional(),
  external_simulation_only: z.boolean().default(false),
  created_by_member_id: communicationUuidSchema.nullable().optional(),
  source_reference: sourceReferenceSchema.nullable().optional(),
  submitted_at: z.string().nullable().optional(),
  published_at: z.string().nullable().optional(),
  cancelled_at: z.string().nullable().optional(),
  cancelled_by_member_id: communicationUuidSchema.nullable().optional(),
  cancellation_reason: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const listCommunicationRequestsQuerySchema = z.object({
  request_type: z.enum(ALL_REQUEST_TYPES).optional(),
  category: communicationCategorySchema.optional(),
  channel: communicationChannelSchema.optional(),
  status: communicationRequestStatusSchema.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).max(100_000).optional(),
})

export const listCommunicationRequestsResponseSchema = z.object({
  requests: z.array(communicationRequestRecordSchema),
  total: z.number().int().min(0),
  limit: z.number().int().positive(),
  offset: z.number().int().min(0),
})

export const cancelCommunicationRequestPayloadSchema = z
  .object({
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()

export const rescheduleCommunicationRequestPayloadSchema = z
  .object({
    scheduled_at: z.string().datetime({ offset: true }),
    expected_schedule_revision: z.number().int().positive().optional(),
  })
  .strict()

export const communicationPreviewResponseSchema = z.object({
  request_type: communicationRequestTypeSchema,
  category: communicationCategorySchema,
  channels: z.array(communicationChannelSchema),
  composition_mode: communicationCompositionModeSchema,
  context: contextualResponseMetadataSchema.nullable().optional(),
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
