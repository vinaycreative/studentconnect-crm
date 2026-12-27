import type { z } from "zod"

import type { ExternalCommunicationChannel } from "./channel-settings.types"
import type {
  createSenderIdentityPayloadSchema,
  listSendersResponseSchema,
  safeSenderIdentitySchema,
  selectDefaultSenderPayloadSchema,
  senderActivationStatusSchema,
  senderDefaultSchema,
  senderIdentityTypeSchema,
  senderVerificationStatusSchema,
  simulatedSenderVerificationPayloadSchema,
  updateSenderIdentityPayloadSchema,
} from "./senders.schema"

export type SenderIdentityType = z.output<typeof senderIdentityTypeSchema>
export type SenderVerificationStatus = z.output<
  typeof senderVerificationStatusSchema
>
export type SenderActivationStatus = z.output<
  typeof senderActivationStatusSchema
>
export type SafeSenderIdentity = z.output<typeof safeSenderIdentitySchema>
export type SenderDefault = z.output<typeof senderDefaultSchema>
export type ListSendersResult = z.output<typeof listSendersResponseSchema>

export type ListSendersParams = {
  channel?: ExternalCommunicationChannel
  provider_config_id?: string
  verification_status?: SenderVerificationStatus
  activation_status?: SenderActivationStatus
  limit?: number
  offset?: number
}

export type CreateSenderIdentityPayload = z.input<
  typeof createSenderIdentityPayloadSchema
>
export type UpdateSenderIdentityPayload = z.input<
  typeof updateSenderIdentityPayloadSchema
>
export type SelectDefaultSenderPayload = z.input<
  typeof selectDefaultSenderPayloadSchema
>
export type SimulatedSenderVerificationPayload = z.input<
  typeof simulatedSenderVerificationPayloadSchema
>
