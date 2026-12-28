import type { z } from "zod"

import type { AudienceSelectionValue } from "./audience.types"
import type {
  CommunicationCategory,
} from "./communication.types"
import type {
  ALL_REQUEST_TYPES,
  CONTEXTUAL_RESOURCE_TYPES,
  cancelCommunicationRequestPayloadSchema,
  channelCostEstimateSchema,
  channelReadinessPreviewSchema,
  communicationCompositionModeSchema,
  communicationCostEstimateResponseSchema,
  communicationPreviewPayloadSchema,
  communicationPreviewResponseSchema,
  communicationRequestRecordSchema,
  communicationRequestTypeSchema,
  customCompositionSchema,
  listCommunicationRequestsResponseSchema,
  messageCompositionSchema,
  rescheduleCommunicationRequestPayloadSchema,
  sampleRecipientPreviewSchema,
  smsSegmentEstimateSchema,
  sourceReferenceSchema,
  submitCommunicationRequestPayloadSchema,
  submitCommunicationRequestResponseSchema,
  templateCompositionSchema,
} from "./requests.schema"
import type { SafeTemplate } from "./templates.types"

export type CommunicationRequestType = z.output<
  typeof communicationRequestTypeSchema
>

export type ContextualResourceType = (typeof CONTEXTUAL_RESOURCE_TYPES)[number]

export type CommunicationSourceReference = z.output<typeof sourceReferenceSchema>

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

export type AnyCommunicationRequestType = (typeof ALL_REQUEST_TYPES)[number]

export type CommunicationRequestRecord = z.output<
  typeof communicationRequestRecordSchema
>

export type ListCommunicationRequestsParams = {
  request_type?: AnyCommunicationRequestType
  category?: CommunicationCategory
  channel?: "in_app" | "email" | "sms" | "whatsapp"
  status?: CommunicationRequestRecord["status"]
  from?: string
  to?: string
  limit?: number
  offset?: number
}

export type ListCommunicationRequestsResult = z.output<
  typeof listCommunicationRequestsResponseSchema
>

export type CancelCommunicationRequestPayload = z.input<
  typeof cancelCommunicationRequestPayloadSchema
>

export type RescheduleCommunicationRequestPayload = z.input<
  typeof rescheduleCommunicationRequestPayloadSchema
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
