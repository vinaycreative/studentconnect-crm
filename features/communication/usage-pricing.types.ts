import type { z } from "zod"

import type {
  channelPriceQuerySchema,
  channelPriceResponseSchema,
  communicationBillableUnitSchema,
  communicationPriceRecordSchema,
  communicationUsagePaginationSchema,
  communicationUsagePeriodSchema,
  communicationUsageResponseSchema,
  externalBillingResponsibilitySchema,
  usageQuerySchema,
} from "./usage-pricing.schema"

export type CommunicationBillableUnit = z.infer<
  typeof communicationBillableUnitSchema
>
export type ExternalBillingResponsibility = z.infer<
  typeof externalBillingResponsibilitySchema
>
export type GetChannelPriceParams = z.infer<typeof channelPriceQuerySchema>
export type CommunicationPriceRecord = z.infer<
  typeof communicationPriceRecordSchema
>
export type ChannelPriceResult = z.infer<typeof channelPriceResponseSchema>

export type ListUsageParams = Partial<z.infer<typeof usageQuerySchema>>
export type CommunicationUsagePeriod = z.infer<
  typeof communicationUsagePeriodSchema
>
export type CommunicationUsagePagination = z.infer<
  typeof communicationUsagePaginationSchema
>
export type CommunicationUsageResult = z.infer<
  typeof communicationUsageResponseSchema
>
