import type { z } from "zod"

import type { AudienceSelectionValue } from "./audience.types"
import type {
  CommunicationCategory,
} from "./communication.types"
import type {
  channelCostEstimateSchema,
  channelReadinessPreviewSchema,
  communicationCompositionModeSchema,
  communicationCostEstimateResponseSchema,
  communicationPreviewPayloadSchema,
  communicationPreviewResponseSchema,
  communicationRequestTypeSchema,
  customCompositionSchema,
  messageCompositionSchema,
  sampleRecipientPreviewSchema,
  smsSegmentEstimateSchema,
  submitCommunicationRequestPayloadSchema,
  submitCommunicationRequestResponseSchema,
  templateCompositionSchema,
} from "./requests.schema"
import type { SafeTemplate } from "./templates.types"

export type CommunicationRequestType = z.output<
  typeof communicationRequestTypeSchema
>

export type CommunicationCompositionMode = z.output<
  typeof communicationCompositionModeSchema
>

export type CustomComposition = z.output<typeof customCompositionSchema>

export type TemplateComposition = z.output<typeof templateCompositionSchema>

export type MessageComposition = z.output<typeof messageCompositionSchema>

export type CommunicationPreviewPayload = z.input<
  typeof communicationPreviewPayloadSchema
>

export type SmsSegmentEstimate = z.output<typeof smsSegmentEstimateSchema>

export type ChannelReadinessPreview = z.output<
  typeof channelReadinessPreviewSchema
>

export type SampleRecipientPreview = z.output<
  typeof sampleRecipientPreviewSchema
>

export type CommunicationPreviewResult = z.output<
  typeof communicationPreviewResponseSchema
>

export type ChannelCostEstimate = z.output<typeof channelCostEstimateSchema>

export type CommunicationCostEstimateResult = z.output<
  typeof communicationCostEstimateResponseSchema
>

export type SubmitCommunicationRequestPayload = z.input<
  typeof submitCommunicationRequestPayloadSchema
>

export type SubmitCommunicationRequestResult = z.output<
  typeof submitCommunicationRequestResponseSchema
>

export type CompositionFormState = {
  mode: CommunicationCompositionMode
  title: string
  subject: string
  content: string
  selectedTemplate: SafeTemplate | null
  variables: Record<string, string>
}

/**
 * Clean handoff contract exposed by the unified composer for COM-FE-12
 * (Review, Cost Estimate, Credit Check & Final Submission).
 */
export type CommunicationComposerDraft = {
  requestType: CommunicationRequestType
  category: CommunicationCategory
  audience: AudienceSelectionValue
  composition: CompositionFormState
  payload: CommunicationPreviewPayload | null
  latestPreview: CommunicationPreviewResult | null
  isPreviewCurrent: boolean
}
