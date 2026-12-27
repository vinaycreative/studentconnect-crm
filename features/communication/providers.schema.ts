import { z } from "zod"

import {
  externalCommunicationChannelSchema,
  providerOwnershipModelSchema,
} from "./channel-settings.schema"
import { communicationPaginationSchema, communicationUuidSchema } from "./communication.schema"

export const PROVIDER_IDS = [
  "smtp",
  "resend",
  "ses",
  "msg91",
  "meta_cloud",
] as const

export const PROVIDER_STATUSES = [
  "draft",
  "validated",
  "verified",
  "active",
  "disabled",
  "invalid",
] as const

export const providerIdSchema = z.enum(PROVIDER_IDS)
export const providerStatusSchema = z.enum(PROVIDER_STATUSES)

/**
 * Safe provider configuration DTO matching backend `SAFE_PROVIDER_COLUMNS`.
 * Never contains plaintext credentials, ciphertexts, IVs, tags, or key versions.
 */
export const safeProviderConfigSchema = z.object({
  id: communicationUuidSchema,
  ownership_model: providerOwnershipModelSchema,
  institute_id: communicationUuidSchema.nullable(),
  channel: externalCommunicationChannelSchema,
  provider: providerIdSchema,
  account_label: z.string(),
  provider_account_id: z.string(),
  is_simulated: z.boolean(),
  status: providerStatusSchema,
  config: z.record(z.string(), z.unknown()).default({}),
  credentials_configured: z.boolean(),
  credentials_updated_at: z.string().nullable(),
  version: z.number().int().min(1),
  validated_at: z.string().nullable(),
  verified_at: z.string().nullable(),
  verification_mode: z.string().nullable(),
  last_error_code: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const listProvidersResponseSchema = z.object({
  providers: z.array(safeProviderConfigSchema),
  pagination: communicationPaginationSchema,
})

export const listProvidersParamsSchema = z.object({
  channel: externalCommunicationChannelSchema.optional(),
  provider: providerIdSchema.optional(),
  status: providerStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export const createProviderConfigPayloadSchema = z
  .object({
    channel: externalCommunicationChannelSchema,
    provider: providerIdSchema,
    account_label: z.string().trim().min(1).max(120),
    provider_account_id: z.string().trim().min(1).max(160),
    is_simulated: z.boolean().default(false),
    config: z.record(z.string(), z.unknown()).default({}),
    credentials: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()

export const updateProviderConfigPayloadSchema = z
  .object({
    expected_version: z.number().int().positive(),
    account_label: z.string().trim().min(1).max(120).optional(),
    config: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine(
    (payload) =>
      payload.account_label !== undefined || payload.config !== undefined,
    { message: "Provide at least one updatable configuration field." }
  )

export const replaceProviderCredentialsPayloadSchema = z
  .object({
    expected_version: z.number().int().positive(),
    credentials: z.record(z.string(), z.unknown()),
  })
  .strict()

export const validateProviderActionPayloadSchema = z
  .object({
    expected_version: z.number().int().positive().optional(),
    simulate_verification: z.boolean().optional(),
  })
  .strict()

export const validateProviderResponseSchema = z.object({
  provider: safeProviderConfigSchema,
  validation_outcome: providerStatusSchema,
  remote_verified: z.boolean(),
  note: z.string(),
})

export const selectChannelProviderPayloadSchema = z
  .object({
    expected_version: z.number().int().min(0).max(2_147_483_646),
    channel: externalCommunicationChannelSchema,
    provider_config_id: communicationUuidSchema.nullable(),
  })
  .strict()

export const selectChannelProviderResponseSchema = z.object({
  version: z.number().int().min(1),
  email_provider_config_id: communicationUuidSchema.nullable(),
  sms_provider_config_id: communicationUuidSchema.nullable(),
  whatsapp_provider_config_id: communicationUuidSchema.nullable(),
  updated_at: z.string().nullable(),
})
