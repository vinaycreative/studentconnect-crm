import type { z } from "zod"

import type {
  CommunicationChannel,
  CommunicationRecipientCategory,
} from "./communication.types"
import type {
  ANNOUNCEMENT_AUDIENCE_TYPES,
  MANUAL_AUDIENCE_TYPES,
  audiencePreviewPayloadSchema,
  audiencePreviewResponseSchema,
  audienceTargetSchema,
  channelResolutionSummarySchema,
} from "./audience.schema"

export type AnnouncementAudienceType =
  (typeof ANNOUNCEMENT_AUDIENCE_TYPES)[number]

export type ManualAudienceType = (typeof MANUAL_AUDIENCE_TYPES)[number]

export type AudienceTarget = z.output<typeof audienceTargetSchema>

export type AudiencePreviewPayload = z.input<typeof audiencePreviewPayloadSchema>

export type ChannelResolutionSummary = z.output<
  typeof channelResolutionSummarySchema
>

export type AudiencePreviewResult = z.output<
  typeof audiencePreviewResponseSchema
>

export type SelectedAudienceTarget = {
  key: string
  label: string
  subtitle?: string
  target: AudienceTarget
}

export type AudienceSelectionValue = {
  targets: SelectedAudienceTarget[]
  recipient_categories: CommunicationRecipientCategory[]
  channels: CommunicationChannel[]
}
