import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  communicationEntitlementsSchema,
  communicationSettingsSchema,
  supportedCommunicationProvidersResponseSchema,
  updateCommunicationChannelsPayloadSchema,
} from "./channel-settings.schema"
import type {
  CommunicationEntitlements,
  CommunicationSettings,
  SupportedCommunicationProvider,
  UpdateCommunicationChannelsPayload,
} from "./channel-settings.types"

export async function getCommunicationSettings(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<CommunicationSettings> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/settings"),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(communicationSettingsSchema, data)
}

export async function updateCommunicationChannelSettings(
  instituteId: string,
  payload: UpdateCommunicationChannelsPayload,
  options?: { signal?: AbortSignal }
): Promise<CommunicationSettings> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload =
    updateCommunicationChannelsPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(validInstituteId, "/communication/settings"),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(communicationSettingsSchema, data)
}

export async function getCommunicationEntitlements(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<CommunicationEntitlements> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/entitlements"),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(communicationEntitlementsSchema, data)
}

export async function getSupportedCommunicationProviders(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<SupportedCommunicationProvider[]> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/providers/supported"
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    supportedCommunicationProvidersResponseSchema,
    data
  ).providers
}
