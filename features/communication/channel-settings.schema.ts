import { z } from "zod"

import { COMMUNICATION_CHANNELS } from "./constants"

export const externalCommunicationChannelSchema = z.enum([
  "email",
  "sms",
  "whatsapp",
])

export const providerOwnershipModelSchema = z.enum(["managed", "institute"])

export const providerResolutionReasonSchema = z.enum([
  "CHANNEL_DISABLED",
  "PROVIDER_NOT_SELECTED",
  "PROVIDER_UNAVAILABLE",
  "PROVIDER_INVALID",
  "PROVIDER_NOT_VERIFIED",
  "SIMULATED_ONLY",
  "INTEGRATION_NOT_IMPLEMENTED",
])

export const communicationChannelFlagsSchema = z
  .object({
    in_app: z.boolean(),
    email: z.boolean(),
    sms: z.boolean(),
    whatsapp: z.boolean(),
  })
  .strict()

export const communicationSettingsSchema = z.object({
  version: z.number().int().min(0).max(2147483646),
  timezone: z.string(),
  updated_at: z.string().nullable(),
  updated_by_member_id: z.string().nullable(),
  channels: communicationChannelFlagsSchema,
  categories: z.record(z.string(), z.boolean()).default({}),
  category_channels: z
    .record(z.string(), z.record(z.string(), z.boolean().optional()))
    .default({}),
  events: z.record(z.string(), z.unknown()).default({}),
  reminders: z.record(z.string(), z.unknown()).default({}),
  guardians: z.record(z.string(), z.unknown()).default({}),
  quiet_hours: z.record(z.string(), z.unknown()).default({}),
  low_credit_threshold_micro_paise: z.number().int().positive().nullable().optional(),
})

export const updateCommunicationChannelsPayloadSchema = z
  .object({
    expected_version: z.number().int().min(0).max(2147483646),
    channels: z
      .object(
        Object.fromEntries(
          COMMUNICATION_CHANNELS.map((key) => [key, z.boolean().optional()])
        ) as Record<
          (typeof COMMUNICATION_CHANNELS)[number],
          z.ZodOptional<z.ZodBoolean>
        >
      )
      .strict()
      .refine((channels) => Object.keys(channels).length > 0, {
        message: "Provide at least one channel change.",
      }),
  })
  .strict()

export const communicationChannelEntitlementSchema = z.object({
  channel: externalCommunicationChannelSchema,
  enabled: z.boolean(),
  ownership: z.object({
    managed: z.boolean(),
    institute: z.boolean(),
  }),
  included_monthly_allowance: z.object({
    configured: z.boolean(),
    limit: z.number().nullable(),
    unlimited: z.boolean(),
    remaining: z.number().nullable(),
    source: z.string(),
    period: z.string(),
  }),
  source: z.string(),
  provider_account: z.object({
    available: z.boolean(),
    simulated_available: z.boolean(),
    provider: z.string().nullable(),
    ownership_model: providerOwnershipModelSchema.nullable(),
    reason: z.string(),
  }),
  unavailable_reason: z.string().nullable(),
})

export const communicationEntitlementsSchema = z.object({
  institute_id: z.string().uuid(),
  subscription_status: z.string(),
  subscription_id: z.string().uuid().nullable(),
  plan_version_id: z.string().uuid().nullable(),
  business_operations_enabled: z.boolean(),
  prepaid_credits_eligible: z.boolean(),
  prepaid_credits_source: z.string(),
  channels: z.array(communicationChannelEntitlementSchema),
  actual_allowance_remaining_available: z.boolean(),
  credit_balance_available: z.boolean(),
})

export const supportedCommunicationProviderSchema = z.object({
  provider: z.string(),
  channel: externalCommunicationChannelSchema,
  supported_ownership_models: z.array(providerOwnershipModelSchema),
  required_credential_fields: z.array(z.string()),
  optional_credential_fields: z.array(z.string()),
  supports_callbacks: z.boolean(),
  supports_templates: z.boolean(),
  integration_status: z.string(),
})

export const supportedCommunicationProvidersResponseSchema = z.object({
  providers: z.array(supportedCommunicationProviderSchema),
})
