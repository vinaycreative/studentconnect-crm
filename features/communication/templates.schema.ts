import { z } from "zod"

import {
  externalCommunicationChannelSchema,
  providerOwnershipModelSchema,
} from "./channel-settings.schema"
import {
  communicationChannelSchema,
  communicationPaginationSchema,
  communicationUuidSchema,
  templateApprovalStatusSchema,
} from "./communication.schema"
import { providerIdSchema } from "./providers.schema"

export const TEMPLATE_CATEGORIES = [
  "announcement",
  "enquiry",
  "student",
  "fees",
  "attendance",
  "academic",
  "exam",
  "website",
  "communication",
  "platform",
] as const

export const TEMPLATE_STATUSES = [
  "draft",
  "active",
  "disabled",
  "archived",
] as const

export const templateCategorySchema = z.enum(TEMPLATE_CATEGORIES)
export const templateStatusSchema = z.enum(TEMPLATE_STATUSES)
export const templateOwnershipSchema = z.enum(["system", "institute"])

export const safeTemplateSchema = z.object({
  id: communicationUuidSchema,
  ownership_model: templateOwnershipSchema,
  institute_id: communicationUuidSchema.nullable(),
  template_key: z.string(),
  event_type: z.string().nullable(),
  category: templateCategorySchema,
  channel: communicationChannelSchema,
  language: z.string(),
  name: z.string(),
  subject: z.string().nullable(),
  content: z.record(z.string(), z.unknown()).default({}),
  variable_schema: z.array(z.string()).default([]),
  mandatory_variables: z.array(z.string()).default([]),
  version_number: z.number().int().min(1),
  status: templateStatusSchema,
  allow_customization: z.boolean(),
  system_template_id: communicationUuidSchema.nullable(),
  revision: z.number().int().min(1),
  activated_at: z.string().nullable(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const listTemplatesResponseSchema = z.object({
  templates: z.array(safeTemplateSchema),
  pagination: communicationPaginationSchema,
})

export const listTemplatesQuerySchema = z.object({
  template_key: z.string().trim().min(1).max(100).optional(),
  category: templateCategorySchema.optional(),
  channel: communicationChannelSchema.optional(),
  language: z.string().trim().min(2).max(5).optional(),
  status: templateStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})

export const templateVariableSpecSchema = z.object({
  id: z.string(),
  type: z.string(),
  maxLength: z.number().optional(),
  privacy: z.string(),
  channels: z.array(communicationChannelSchema),
  sampleValue: z.union([z.string(), z.number()]),
})

export const listTemplateVariablesResponseSchema = z.object({
  variables: z.array(templateVariableSpecSchema),
})

export const customizeTemplatePayloadSchema = z
  .object({
    system_template_id: communicationUuidSchema,
    language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    subject: z.string().trim().min(1).max(200).nullable().optional(),
    content: z.record(z.string(), z.unknown()),
  })
  .strict()

export const updateDraftTemplatePayloadSchema = z
  .object({
    expected_revision: z.number().int().positive(),
    name: z.string().trim().min(1).max(120).optional(),
    subject: z.string().trim().min(1).max(200).nullable().optional(),
    content: z.record(z.string(), z.unknown()).optional(),
    allow_customization: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).some((k) => k !== "expected_revision"), {
    message: "Provide at least one updatable field.",
  })

export const createTemplateVersionPayloadSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    subject: z.string().trim().min(1).max(200).nullable().optional(),
    content: z.record(z.string(), z.unknown()),
  })
  .strict()

export const activateTemplatePayloadSchema = z
  .object({
    expected_revision: z.number().int().positive(),
  })
  .strict()

export const restoreDefaultTemplatePayloadSchema = z
  .object({
    template_key: z.string().min(1).max(100),
    channel: communicationChannelSchema,
    language: z.string().default("en"),
  })
  .strict()

export const restoreDefaultTemplateResponseSchema = z.object({
  restored: z.boolean(),
  disabled_override_count: z.number().int().min(0),
})

export const previewTemplatePayloadSchema = z
  .object({
    variables: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
    timezone: z.string().min(1).max(64).default("Asia/Kolkata"),
  })
  .strict()

export const previewTemplateResponseSchema = z.object({
  template_id: communicationUuidSchema,
  template_key: z.string(),
  channel: communicationChannelSchema,
  language: z.string(),
  version_number: z.number().int().min(1),
  rendered: z.record(z.string(), z.unknown()),
  variables_used: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  informational_only: z.boolean(),
})

export const templateApprovalSchema = z.object({
  id: communicationUuidSchema,
  ownership_model: providerOwnershipModelSchema,
  institute_id: communicationUuidSchema.nullable(),
  template_id: communicationUuidSchema,
  provider_config_id: communicationUuidSchema,
  sender_identity_id: communicationUuidSchema.nullable(),
  provider: providerIdSchema,
  channel: externalCommunicationChannelSchema,
  language: z.string(),
  provider_template_ref: z.string().nullable(),
  provider_template_category: z.string().nullable(),
  approval_status: templateApprovalStatusSchema,
  approval_mode: z.string().nullable(),
  is_simulated: z.boolean(),
  rejection_reason: z.string().nullable(),
  submitted_at: z.string().nullable(),
  decided_at: z.string().nullable(),
  version: z.number().int().min(1),
  created_at: z.string(),
  updated_at: z.string(),
})

export const listTemplateApprovalsResponseSchema = z.object({
  approvals: z.array(templateApprovalSchema),
})

export const createTemplateApprovalPayloadSchema = z
  .object({
    template_id: communicationUuidSchema,
    provider_config_id: communicationUuidSchema,
    sender_identity_id: communicationUuidSchema.nullable().optional(),
    provider_template_ref: z.string().trim().min(1).max(160).nullable().optional(),
    provider_template_category: z
      .enum(["utility", "authentication", "marketing", "transactional", "service"])
      .nullable()
      .optional(),
    is_simulated: z.boolean().default(false),
  })
  .strict()

export const simulateTemplateApprovalPayloadSchema = z
  .object({
    expected_version: z.number().int().positive(),
    outcome: z.enum([
      "pending_approval",
      "approved",
      "rejected",
      "paused",
      "revoked",
    ]),
    provider_template_ref: z.string().trim().min(1).max(160).optional(),
    rejection_reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
