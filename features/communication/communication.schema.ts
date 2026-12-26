import { z } from "zod"

import {
  ANNOUNCEMENT_STATUSES,
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CHANNELS,
  COMMUNICATION_RECIPIENT_CATEGORIES,
  COMMUNICATION_REQUEST_STATUSES,
  DEFAULT_COMMUNICATION_PAGE_LIMIT,
  DELIVERY_STATUSES,
  MAX_COMMUNICATION_PAGE_LIMIT,
  TEMPLATE_APPROVAL_STATUSES,
} from "./constants"

export const communicationUuidSchema = z.string().uuid()

export const communicationChannelSchema = z.enum(COMMUNICATION_CHANNELS)

export const communicationRecipientCategorySchema = z.enum(
  COMMUNICATION_RECIPIENT_CATEGORIES
)

export const communicationCategorySchema = z.enum(COMMUNICATION_CATEGORIES)

export const announcementStatusSchema = z.enum(ANNOUNCEMENT_STATUSES)

export const communicationRequestStatusSchema = z.enum(
  COMMUNICATION_REQUEST_STATUSES
)

export const deliveryStatusSchema = z.enum(DELIVERY_STATUSES)

export const templateApprovalStatusSchema = z.enum(TEMPLATE_APPROVAL_STATUSES)

export const communicationPaginationParamsSchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_COMMUNICATION_PAGE_LIMIT)
    .default(DEFAULT_COMMUNICATION_PAGE_LIMIT),
  offset: z.coerce.number().int().min(0).default(0),
})

export const communicationPaginationSchema = z.object({
  limit: z.number().int().min(1),
  offset: z.number().int().min(0),
  total: z.number().int().min(0),
  has_more: z.boolean(),
})

export function createCommunicationDataEnvelopeSchema<
  T extends z.ZodTypeAny,
>(dataSchema: T) {
  return z.object({
    data: dataSchema,
  })
}
