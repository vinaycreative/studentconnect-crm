import { z } from "zod"

import {
  externalCommunicationChannelSchema,
  providerOwnershipModelSchema,
} from "./channel-settings.schema"
import { communicationPaginationSchema, communicationUuidSchema } from "./communication.schema"
import { providerIdSchema } from "./providers.schema"

export const SENDER_IDENTITY_TYPES = [
  "email_address",
  "email_domain",
  "sms_sender_id",
  "whatsapp_phone",
] as const

export const SENDER_VERIFICATION_STATUSES = [
  "unverified",
  "pending_verification",
  "verified",
  "rejected",
  "revoked",
] as const

export const SENDER_ACTIVATION_STATUSES = [
  "inactive",
  "active",
  "disabled",
] as const

export const senderIdentityTypeSchema = z.enum(SENDER_IDENTITY_TYPES)
export const senderVerificationStatusSchema = z.enum(
  SENDER_VERIFICATION_STATUSES
)
export const senderActivationStatusSchema = z.enum(SENDER_ACTIVATION_STATUSES)

export const safeSenderIdentitySchema = z.object({
  id: communicationUuidSchema,
  ownership_model: providerOwnershipModelSchema,
  institute_id: communicationUuidSchema.nullable(),
  provider_config_id: communicationUuidSchema,
  channel: externalCommunicationChannelSchema,
  provider: providerIdSchema,
  identity_type: senderIdentityTypeSchema,
  display_name: z.string(),
  sender_value: z.string(),
  reply_to_email: z.string().nullable(),
  provider_identity_ref: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  is_simulated: z.boolean(),
  verification_status: senderVerificationStatusSchema,
  verification_mode: z.string().nullable(),
  verified_at: z.string().nullable(),
  activation_status: senderActivationStatusSchema,
  failure_reason: z.string().nullable(),
  version: z.number().int().min(1),
  created_at: z.string(),
  updated_at: z.string(),
})

export const listSendersResponseSchema = z.object({
  sender_identities: z.array(safeSenderIdentitySchema),
  pagination: communicationPaginationSchema,
})

export const listSendersQuerySchema = z.object({
  channel: externalCommunicationChannelSchema.optional(),
  provider_config_id: communicationUuidSchema.optional(),
  verification_status: senderVerificationStatusSchema.optional(),
  activation_status: senderActivationStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export const senderDefaultSchema = z.object({
  institute_id: communicationUuidSchema,
  channel: externalCommunicationChannelSchema,
  provider_config_id: communicationUuidSchema,
  sender_identity_id: communicationUuidSchema,
  updated_at: z.string().nullable(),
})

export const listSenderDefaultsResponseSchema = z.object({
  defaults: z.array(senderDefaultSchema),
})

export const createSenderIdentityPayloadSchema = z
  .object({
    provider_config_id: communicationUuidSchema,
    identity_type: senderIdentityTypeSchema,
    display_name: z.string().trim().min(1).max(120),
    sender_value: z.string().trim().min(1).max(320),
    reply_to_email: z.string().email().max(320).nullable().optional(),
    provider_identity_ref: z.string().trim().min(1).max(255).nullable().optional(),
    metadata: z
      .record(
        z.string(),
        z.union([z.string().max(255), z.number(), z.boolean(), z.null()])
      )
      .optional(),
    is_simulated: z.boolean().default(false),
  })
  .strict()

export const updateSenderIdentityPayloadSchema = z
  .object({
    expected_version: z.number().int().positive(),
    display_name: z.string().trim().min(1).max(120).optional(),
    sender_value: z.string().trim().min(1).max(320).optional(),
    provider_config_id: communicationUuidSchema.optional(),
    reply_to_email: z.string().email().max(320).nullable().optional(),
    provider_identity_ref: z.string().trim().min(1).max(255).nullable().optional(),
    metadata: z
      .record(
        z.string(),
        z.union([z.string().max(255), z.number(), z.boolean(), z.null()])
      )
      .optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).some((key) => key !== "expected_version"),
    { message: "Provide at least one updatable field." }
  )

export const selectDefaultSenderPayloadSchema = z
  .object({
    channel: externalCommunicationChannelSchema,
    provider_config_id: communicationUuidSchema,
    sender_identity_id: communicationUuidSchema,
  })
  .strict()

export const simulatedSenderVerificationPayloadSchema = z
  .object({
    expected_version: z.number().int().positive(),
    outcome: z.enum([
      "verified",
      "rejected",
      "revoked",
      "pending_verification",
    ]),
    failure_reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
