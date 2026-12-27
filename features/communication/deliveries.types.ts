import type { z } from "zod"

import type {
  CommunicationRecipientCategory,
  DeliveryStatus,
} from "./communication.types"
import type {
  cancelDeliveryPayloadSchema,
  deliveryAttemptSchema,
  deliveryProviderEventSchema,
  deliveryRecordSchema,
  listDeliveriesResponseSchema,
  listDeliveryAttemptsResponseSchema,
  listDeliveryEventsResponseSchema,
  reconcileDeliveryPayloadSchema,
  reconcileDeliveryResponseSchema,
} from "./deliveries.schema"
import type { CommunicationProviderId } from "./providers.types"

export type DeliveryRecord = z.output<typeof deliveryRecordSchema>

export type DeliveryAttempt = z.output<typeof deliveryAttemptSchema>

export type DeliveryProviderEvent = z.output<typeof deliveryProviderEventSchema>

export type ListDeliveriesParams = {
  request_id?: string
  channel?: "email" | "sms" | "whatsapp"
  provider?: CommunicationProviderId
  status?: DeliveryStatus
  recipient_type?: CommunicationRecipientCategory
  from?: string
  to?: string
  limit?: number
  offset?: number
}

export type ListDeliveriesResult = z.output<typeof listDeliveriesResponseSchema>

export type ListDeliveryAttemptsResult = z.output<
  typeof listDeliveryAttemptsResponseSchema
>

export type ListDeliveryEventsResult = z.output<
  typeof listDeliveryEventsResponseSchema
>

export type ReconcileDeliveryPayload = z.input<
  typeof reconcileDeliveryPayloadSchema
>

export type ReconcileDeliveryResult = z.output<
  typeof reconcileDeliveryResponseSchema
>

export type CancelDeliveryPayload = z.input<typeof cancelDeliveryPayloadSchema>
