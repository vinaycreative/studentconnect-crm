import { z } from "zod"

import {
  externalCommunicationChannelSchema,
  providerOwnershipModelSchema,
} from "./channel-settings.schema"

export const communicationBillableUnitSchema = z.enum([
  "email_recipient",
  "sms_segment",
  "whatsapp_message",
])

export const externalBillingResponsibilitySchema = z.enum([
  "studentconnect",
  "institute",
])

export const communicationPriceCategorySchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_]{0,39}$/, "Price category must be lowercase snake_case.")

export const channelPriceQuerySchema = z
  .object({
    channel: externalCommunicationChannelSchema,
    category: communicationPriceCategorySchema,
    billable_unit: communicationBillableUnitSchema,
    destination_country: z
      .string()
      .regex(/^[A-Z]{2}$/, "Destination country must be a 2-letter ISO code.")
      .optional(),
    effective_at: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()

export const communicationPriceRecordSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int().nonnegative(),
  channel: externalCommunicationChannelSchema,
  provider: z.string(),
  provider_ownership_model: providerOwnershipModelSchema,
  destination_scope: z.string(),
  category: z.string(),
  billable_unit: communicationBillableUnitSchema,
  currency: z.string(),
  selling_price_micro_paise: z.string().nullable(),
  effective_from: z.string(),
  effective_to: z.string().nullable(),
})

export const channelPriceResponseSchema = z.object({
  available: z.boolean(),
  reason: z.string().nullable(),
  external_billing_responsibility: externalBillingResponsibilitySchema.nullable(),
  price: communicationPriceRecordSchema.nullable(),
})

const nonNegativeIntSchema = z
  .union([z.number(), z.string()])
  .transform((value) => Number(value))
  .refine(
    (value) => Number.isFinite(value) && Number.isInteger(value) && value >= 0,
    "Expected a non-negative integer."
  )

export const usageQuerySchema = z
  .object({
    channel: externalCommunicationChannelSchema.optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).max(1_000_000).default(0),
  })
  .strict()

export const communicationUsagePeriodSchema = z.object({
  id: z.string().uuid(),
  channel: externalCommunicationChannelSchema,
  period_start: z.string(),
  period_end: z.string(),
  timezone_snapshot: z.string(),
  subscription_id: z.string().uuid().nullable(),
  plan_version_id: z.string().uuid().nullable(),
  included_allowance_limit: z
    .union([z.number(), z.string(), z.null()])
    .transform((value) => (value === null ? null : Number(value)))
    .refine(
      (value) =>
        value === null ||
        (Number.isFinite(value) && Number.isInteger(value) && value >= 0),
      "Expected a non-negative integer or null."
    ),
  reserved_units: nonNegativeIntSchema,
  consumed_units: nonNegativeIntSchema,
  is_test: z.boolean(),
  created_at: z.string(),
})

export const communicationUsagePaginationSchema = z.object({
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const communicationUsageResponseSchema = z.object({
  periods: z.array(communicationUsagePeriodSchema),
  pagination: communicationUsagePaginationSchema,
})
