import { HttpError, http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import { communicationUuidSchema } from "./communication.schema"
import {
  createProviderConfigPayloadSchema,
  listProvidersParamsSchema,
  listProvidersResponseSchema,
  replaceProviderCredentialsPayloadSchema,
  safeProviderConfigSchema,
  selectChannelProviderPayloadSchema,
  selectChannelProviderResponseSchema,
  updateProviderConfigPayloadSchema,
  validateProviderActionPayloadSchema,
  validateProviderResponseSchema,
} from "./providers.schema"
import type {
  CreateProviderConfigPayload,
  ListProvidersParams,
  ListProvidersResult,
  ReplaceProviderCredentialsPayload,
  SafeProviderConfig,
  SelectChannelProviderPayload,
  SelectChannelProviderResult,
  UpdateProviderConfigPayload,
  ValidateProviderActionPayload,
  ValidateProviderResult,
} from "./providers.types"

function validateProviderId(providerConfigId: string): string {
  try {
    return communicationUuidSchema.parse(providerConfigId)
  } catch {
    throw new HttpError("Provider configuration ID must be a valid UUID.", {
      code: "VALIDATION_ERROR",
    })
  }
}

export async function listManagedProviders(
  instituteId: string,
  params?: Omit<ListProvidersParams, "status">,
  options?: { signal?: AbortSignal }
): Promise<ListProvidersResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const parsedParams = listProvidersParamsSchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/providers/managed"
    ),
    {
      params: buildCommunicationQueryParams({
        channel: parsedParams.channel,
        provider: parsedParams.provider,
        limit: parsedParams.limit,
        offset: parsedParams.offset,
      }),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listProvidersResponseSchema, data)
}

export async function listInstituteProviders(
  instituteId: string,
  params?: ListProvidersParams,
  options?: { signal?: AbortSignal }
): Promise<ListProvidersResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const parsedParams = listProvidersParamsSchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/providers"),
    {
      params: buildCommunicationQueryParams(parsedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listProvidersResponseSchema, data)
}

export async function getInstituteProvider(
  instituteId: string,
  providerConfigId: string,
  options?: { signal?: AbortSignal }
): Promise<SafeProviderConfig> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validConfigId = validateProviderId(providerConfigId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/providers/${validConfigId}`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeProviderConfigSchema, data)
}

export async function createInstituteProvider(
  instituteId: string,
  payload: CreateProviderConfigPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeProviderConfig> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = createProviderConfigPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(validInstituteId, "/communication/providers"),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeProviderConfigSchema, data)
}

export async function updateInstituteProvider(
  instituteId: string,
  providerConfigId: string,
  payload: UpdateProviderConfigPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeProviderConfig> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validConfigId = validateProviderId(providerConfigId)
  const validatedPayload = updateProviderConfigPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(
      validInstituteId,
      `/communication/providers/${validConfigId}`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeProviderConfigSchema, data)
}

export async function replaceProviderCredentials(
  instituteId: string,
  providerConfigId: string,
  payload: ReplaceProviderCredentialsPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeProviderConfig> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validConfigId = validateProviderId(providerConfigId)
  const validatedPayload =
    replaceProviderCredentialsPayloadSchema.parse(payload)

  const { data } = await http.put(
    communicationInstitutePath(
      validInstituteId,
      `/communication/providers/${validConfigId}/credentials`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeProviderConfigSchema, data)
}

export async function validateInstituteProvider(
  instituteId: string,
  providerConfigId: string,
  payload?: ValidateProviderActionPayload,
  options?: { signal?: AbortSignal }
): Promise<ValidateProviderResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validConfigId = validateProviderId(providerConfigId)
  const validatedPayload = validateProviderActionPayloadSchema.parse(
    payload ?? {}
  )

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/providers/${validConfigId}/validate`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(validateProviderResponseSchema, data)
}

export async function activateInstituteProvider(
  instituteId: string,
  providerConfigId: string,
  expectedVersion?: number,
  options?: { signal?: AbortSignal }
): Promise<SafeProviderConfig> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validConfigId = validateProviderId(providerConfigId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/providers/${validConfigId}/activate`
    ),
    expectedVersion !== undefined ? { expected_version: expectedVersion } : {},
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeProviderConfigSchema, data)
}

export async function disableInstituteProvider(
  instituteId: string,
  providerConfigId: string,
  expectedVersion?: number,
  options?: { signal?: AbortSignal }
): Promise<SafeProviderConfig> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validConfigId = validateProviderId(providerConfigId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/providers/${validConfigId}/disable`
    ),
    expectedVersion !== undefined ? { expected_version: expectedVersion } : {},
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeProviderConfigSchema, data)
}

export async function selectChannelProvider(
  instituteId: string,
  payload: SelectChannelProviderPayload,
  options?: { signal?: AbortSignal }
): Promise<SelectChannelProviderResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = selectChannelProviderPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/providers/select"
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    selectChannelProviderResponseSchema,
    data
  )
}
