import type { z } from "zod"

import type { CommunicationChannel } from "./communication.types"
import type {
  createTemplateApprovalPayloadSchema,
  createTemplateVersionPayloadSchema,
  customizeTemplatePayloadSchema,
  listTemplatesResponseSchema,
  previewTemplatePayloadSchema,
  previewTemplateResponseSchema,
  restoreDefaultTemplatePayloadSchema,
  restoreDefaultTemplateResponseSchema,
  safeTemplateSchema,
  simulateTemplateApprovalPayloadSchema,
  templateApprovalSchema,
  templateCategorySchema,
  templateStatusSchema,
  templateVariableSpecSchema,
  updateDraftTemplatePayloadSchema,
} from "./templates.schema"

export type TemplateCategory = z.output<typeof templateCategorySchema>
export type TemplateStatus = z.output<typeof templateStatusSchema>
export type SafeTemplate = z.output<typeof safeTemplateSchema>
export type ListTemplatesResult = z.output<typeof listTemplatesResponseSchema>
export type TemplateVariableSpec = z.output<typeof templateVariableSpecSchema>
export type TemplateApproval = z.output<typeof templateApprovalSchema>
export type PreviewTemplateResult = z.output<typeof previewTemplateResponseSchema>
export type RestoreDefaultTemplateResult = z.output<
  typeof restoreDefaultTemplateResponseSchema
>

export type ListTemplatesParams = {
  template_key?: string
  category?: TemplateCategory
  channel?: CommunicationChannel
  language?: string
  status?: TemplateStatus
  limit?: number
  offset?: number
}

export type CustomizeTemplatePayload = z.input<
  typeof customizeTemplatePayloadSchema
>
export type UpdateDraftTemplatePayload = z.input<
  typeof updateDraftTemplatePayloadSchema
>
export type CreateTemplateVersionPayload = z.input<
  typeof createTemplateVersionPayloadSchema
>
export type RestoreDefaultTemplatePayload = z.input<
  typeof restoreDefaultTemplatePayloadSchema
>
export type PreviewTemplatePayload = z.input<
  typeof previewTemplatePayloadSchema
>
export type CreateTemplateApprovalPayload = z.input<
  typeof createTemplateApprovalPayloadSchema
>
export type SimulateTemplateApprovalPayload = z.input<
  typeof simulateTemplateApprovalPayloadSchema
>
