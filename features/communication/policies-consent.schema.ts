import { z } from "zod"

import { externalCommunicationChannelSchema } from "./channel-settings.schema"
import {
  communicationCategorySchema,
  communicationUuidSchema,
} from "./communication.schema"
import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CHANNELS,
} from "./constants"

export const CONSENT_ACTIONS = ["consent", "revoke", "opt_out"] as const
export const CONSENT_STATES = [
  "missing",
  "consent",
  "revoke",
  "opt_out",
] as const
export const GUARDIAN_TARGETING_MODES = ["primary", "all"] as const

const timeHhMmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM format.")

const partialCategoryShape = Object.fromEntries(
  COMMUNICATION_CATEGORIES.map((key) => [key, z.boolean().optional()])
) as Record<
  (typeof COMMUNICATION_CATEGORIES)[number],
  z.ZodOptional<z.ZodBoolean>
>

const partialChannelOverrideShape = Object.fromEntries(
  COMMUNICATION_CHANNELS.map((key) => [
    key,
    z.boolean().nullable().optional(),
  ])
) as Record<
  (typeof COMMUNICATION_CHANNELS)[number],
  z.ZodOptional<z.ZodNullable<z.ZodBoolean>>
>

const partialCategoryChannelsShape = Object.fromEntries(
  COMMUNICATION_CATEGORIES.map((key) => [
    key,
    z.object(partialChannelOverrideShape).strict().optional(),
  ])
) as Record<
  (typeof COMMUNICATION_CATEGORIES)[number],
  z.ZodOptional<z.ZodObject<typeof partialChannelOverrideShape>>
>

export const institutePoliciesCategoryChannelsSchema = z
  .object(partialCategoryChannelsShape)
  .strict()

export const institutePoliciesGuardiansSchema = z
  .object({
    enabled: z.boolean().optional(),
    targeting: z.enum(GUARDIAN_TARGETING_MODES).optional(),
  })
  .strict()

export const institutePoliciesQuietHoursSchema = z
  .object({
    enabled: z.boolean().optional(),
    start: timeHhMmSchema.optional(),
    end: timeHhMmSchema.optional(),
  })
  .strict()
  .refine(
    (qh) =>
      qh.start === undefined || qh.end === undefined || qh.start !== qh.end,
    { message: "Quiet hours start and end times must be different." }
  )

export const updateInstitutePoliciesPayloadSchema = z
  .object({
    expected_version: z.number().int().min(0).max(2147483646),
    categories: z.object(partialCategoryShape).strict().optional(),
    category_channels: institutePoliciesCategoryChannelsSchema.optional(),
    guardians: institutePoliciesGuardiansSchema.optional(),
    quiet_hours: institutePoliciesQuietHoursSchema.optional(),
    low_credit_threshold_micro_paise: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER)
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (payload) =>
      Object.keys(payload.categories ?? {}).length > 0 ||
      Object.values(payload.category_channels ?? {}).some(
        (entry) => entry && Object.keys(entry).length > 0
      ) ||
      Object.keys(payload.guardians ?? {}).length > 0 ||
      Object.keys(payload.quiet_hours ?? {}).length > 0 ||
      payload.low_credit_threshold_micro_paise !== undefined,
    { message: "Provide at least one policy change." }
  )

export const studentConsentQuerySchema = z
  .object({
    channel: externalCommunicationChannelSchema,
    category: communicationCategorySchema,
  })
  .strict()

export const consentActionSchema = z.enum(CONSENT_ACTIONS)
export const consentStateSchema = z.enum(CONSENT_STATES)

export const studentConsentContactSchema = z.object({
  subject_type: z.enum(["student", "guardian"]),
  guardian_slot: z.number().int().min(0).optional(),
  contact_ref: z.string().regex(/^[a-f0-9]{64}$/),
  state: consentStateSchema,
  effective_at: z.string().nullable(),
})

export const studentConsentResponseSchema = z.object({
  channel: externalCommunicationChannelSchema,
  category: communicationCategorySchema,
  contacts: z.array(studentConsentContactSchema),
})

export const recordStudentConsentPayloadSchema = z
  .object({
    channel: externalCommunicationChannelSchema,
    category: communicationCategorySchema,
    contact_ref: z.string().regex(/^[a-f0-9]{64}$/),
    action: consentActionSchema,
    evidence_document_id: communicationUuidSchema.optional(),
  })
  .strict()
  .refine(
    (value) => (value.action === "consent") === Boolean(value.evidence_document_id),
    {
      message:
        "Recording consent requires a verified communication_consent document ID; revoke and opt-out forbid it.",
    }
  )
