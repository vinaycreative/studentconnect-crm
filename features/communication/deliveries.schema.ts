import { z } from "zod"

import {
  externalCommunicationChannelSchema,
  providerOwnershipModelSchema,
} from "./channel-settings.schema"
import {
  communicationRecipientCategorySchema,
  communicationUuidSchema,
  deliveryStatusSchema,
} from "./communication.schema"
import { providerIdSchema } from "./providers.schema"

export const PERMANENT_FAILURE_CODES = [
  "INVALID_DESTINATION",
  "CONSENT_REVOKED",
  "CONSENT_MISSING",
  "OPTED_OUT",
  "UNSUPPORTED_CHANNEL",
] as const

export const deliveryRecordSchema = z
  .object({
    id: communicationUuidSchema,
    institute_id: communicationUuidSchema,
    request_id: communicationUuidSchema.nullable().optional(),
    request_recipient_id: communicationUuidSchema.nullable().optional(),
    announcement_id: communicationUuidSchema.nullable().optional(),
    recipient_type: communicationRecipientCategorySchema,
    student_id: communicationUuidSchema.nullable().optional(),
    member_id: communicationUuidSchema.nullable().optional(),
    guardian_slot: z.number().int().nullable().optional(),
    enquiry_id: communicationUuidSchema.nullable().optional(),
    channel: externalCommunicationChannelSchema,
    destination_masked: z.string().nullable().optional(),
    provider_config_id: communicationUuidSchema.nullable().optional(),
    provider: z.string().nullable().optional(),
    provider_ownership_model: providerOwnershipModelSchema.nullable().optional(),
    sender_identity_id: communicationUuidSchema.nullable().optional(),
    template_id: communicationUuidSchema.nullable().optional(),
    template_approval_id: communicationUuidSchema.nullable().optional(),
    rendered_subject: z.string().nullable().optional(),
    is_simulated: z.boolean().default(false),
    status: deliveryStatusSchema,
    next_attempt_at: z.string().nullable().optional(),
    attempt_count: z.number().int().min(0).default(0),
    max_attempts: z.number().int().min(0).default(3),
    provider_message_id: z.string().nullable().optional(),
    last_error_code: z.string().nullable().optional(),
    last_error_message: z.string().nullable().optional(),
    accepted_at: z.string().nullable().optional(),
    delivered_at: z.string().nullable().optional(),
    read_at: z.string().nullable().optional(),
    cancelled_at: z.string().nullable().optional(),
    cancelled_by_member_id: communicationUuidSchema.nullable().optional(),
    cancellation_reason: z.string().nullable().optional(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .passthrough()

export const listDeliveriesQuerySchema = z.object({
  request_id: communicationUuidSchema.optional(),
  channel: externalCommunicationChannelSchema.optional(),
  provider: providerIdSchema.optional(),
  status: deliveryStatusSchema.optional(),
  recipient_type: communicationRecipientCategorySchema.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).max(100_000).optional(),
})

export const listDeliveriesResponseSchema = z.object({
  deliveries: z.array(deliveryRecordSchema),
  total: z.number().int().min(0),
  limit: z.number().int().positive(),
  offset: z.number().int().min(0),
})

export const deliveryAttemptSchema = z
  .object({
    id: communicationUuidSchema,
    delivery_id: communicationUuidSchema,
    attempt_number: z.number().int().min(1),
    provider_config_id: communicationUuidSchema.nullable().optional(),
    provider: z.string().nullable().optional(),
    status: z.string(),
    started_at: z.string().nullable().optional(),
    completed_at: z.string().nullable().optional(),
    request_correlation_id: z.string().nullable().optional(),
    provider_message_id: z.string().nullable().optional(),
    safe_response_meta: z.record(z.string(), z.unknown()).nullable().optional(),
    error_code: z.string().nullable().optional(),
    error_message: z.string().nullable().optional(),
    retryable: z.boolean().nullable().optional(),
    uncertain: z.boolean().nullable().optional(),
    next_retry_at: z.string().nullable().optional(),
    is_simulated: z.boolean().default(false),
  })
  .passthrough()

export const listDeliveryAttemptsResponseSchema = z.object({
  attempts: z.array(deliveryAttemptSchema),
})

export const deliveryProviderEventSchema = z
  .object({
    id: communicationUuidSchema,
    provider: z.string().nullable().optional(),
    channel: z.string().nullable().optional(),
    provider_event_id: z.string().nullable().optional(),
    provider_message_id: z.string().nullable().optional(),
    event_type: z.string().nullable().optional(),
    normalized_status: z.string().nullable().optional(),
    occurred_at: z.string().nullable().optional(),
    received_at: z.string().nullable().optional(),
    processing_status: z.string().nullable().optional(),
    processing_attempt_count: z.number().int().min(0).default(0),
    last_error_code: z.string().nullable().optional(),
    processed_at: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
  })
  .passthrough()

export const listDeliveryEventsResponseSchema = z.object({
  events: z.array(deliveryProviderEventSchema),
})

export const reconcileDeliveryPayloadSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(10, "Provide at least 10 characters explaining the reconciliation request.")
      .max(500),
  })
  .strict()

export const reconcileDeliveryResponseSchema = z.object({
  delivery_id: communicationUuidSchema,
  queued_provider_events: z.number().int().min(0),
  status: z.string(),
})

export const cancelDeliveryPayloadSchema = z
  .object({
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
