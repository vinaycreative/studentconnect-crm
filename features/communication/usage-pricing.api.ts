import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  channelPriceQuerySchema,
  channelPriceResponseSchema,
  communicationUsageResponseSchema,
  usageQuerySchema,
} from "./usage-pricing.schema"
import type {
  ChannelPriceResult,
  CommunicationUsageResult,
  GetChannelPriceParams,
  ListUsageParams,
} from "./usage-pricing.types"

export async function getCommunicationPrice(
  instituteId: string,
  params: GetChannelPriceParams,
  options?: { signal?: AbortSignal }
): Promise<ChannelPriceResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = channelPriceQuerySchema.parse(params)

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/prices"),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(channelPriceResponseSchema, data)
}

export async function getCommunicationUsage(
  instituteId: string,
  params?: ListUsageParams,
  options?: { signal?: AbortSignal }
): Promise<CommunicationUsageResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = usageQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/usage"),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(communicationUsageResponseSchema, data)
}
