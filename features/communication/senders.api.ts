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
  createSenderIdentityPayloadSchema,
  listSenderDefaultsResponseSchema,
  listSendersQuerySchema,
  listSendersResponseSchema,
  safeSenderIdentitySchema,
  selectDefaultSenderPayloadSchema,
  senderDefaultSchema,
  simulatedSenderVerificationPayloadSchema,
  updateSenderIdentityPayloadSchema,
} from "./senders.schema"
import type {
  CreateSenderIdentityPayload,
  ListSendersParams,
  ListSendersResult,
  SafeSenderIdentity,
  SelectDefaultSenderPayload,
  SenderDefault,
  SimulatedSenderVerificationPayload,
  UpdateSenderIdentityPayload,
} from "./senders.types"

function validateSenderId(senderId: string): string {
  try {
    return communicationUuidSchema.parse(senderId)
  } catch {
    throw new HttpError("Sender identity ID must be a valid UUID.", {
      code: "VALIDATION_ERROR",
    })
  }
}

export async function listAvailableSenders(
  instituteId: string,
  params?: ListSendersParams,
  options?: { signal?: AbortSignal }
): Promise<ListSendersResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const parsedParams = listSendersQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/sender-identities/available"
    ),
    {
      params: buildCommunicationQueryParams(parsedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listSendersResponseSchema, data)
}

export async function listInstituteSenders(
  instituteId: string,
  params?: ListSendersParams,
  options?: { signal?: AbortSignal }
): Promise<ListSendersResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const parsedParams = listSendersQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/sender-identities"
    ),
    {
      params: buildCommunicationQueryParams(parsedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listSendersResponseSchema, data)
}

export async function getSenderIdentity(
  instituteId: string,
  senderId: string,
  options?: { signal?: AbortSignal }
): Promise<SafeSenderIdentity> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validSenderId = validateSenderId(senderId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/sender-identities/${validSenderId}`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeSenderIdentitySchema, data)
}

export async function createSenderIdentity(
  instituteId: string,
  payload: CreateSenderIdentityPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeSenderIdentity> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = createSenderIdentityPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/sender-identities"
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeSenderIdentitySchema, data)
}

export async function updateSenderIdentity(
  instituteId: string,
  senderId: string,
  payload: UpdateSenderIdentityPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeSenderIdentity> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validSenderId = validateSenderId(senderId)
  const validatedPayload = updateSenderIdentityPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(
      validInstituteId,
      `/communication/sender-identities/${validSenderId}`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeSenderIdentitySchema, data)
}

export async function simulateSenderVerification(
  instituteId: string,
  senderId: string,
  payload: SimulatedSenderVerificationPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeSenderIdentity> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validSenderId = validateSenderId(senderId)
  const validatedPayload =
    simulatedSenderVerificationPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/sender-identities/${validSenderId}/simulate-verification`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeSenderIdentitySchema, data)
}

export async function activateSenderIdentity(
  instituteId: string,
  senderId: string,
  expectedVersion?: number,
  options?: { signal?: AbortSignal }
): Promise<SafeSenderIdentity> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validSenderId = validateSenderId(senderId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/sender-identities/${validSenderId}/activate`
    ),
    expectedVersion !== undefined ? { expected_version: expectedVersion } : {},
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeSenderIdentitySchema, data)
}

export async function disableSenderIdentity(
  instituteId: string,
  senderId: string,
  expectedVersion?: number,
  options?: { signal?: AbortSignal }
): Promise<SafeSenderIdentity> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validSenderId = validateSenderId(senderId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/sender-identities/${validSenderId}/disable`
    ),
    expectedVersion !== undefined ? { expected_version: expectedVersion } : {},
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(safeSenderIdentitySchema, data)
}

export async function listSenderDefaults(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<SenderDefault[]> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/sender-identities/defaults"
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listSenderDefaultsResponseSchema, data)
    .defaults
}

export async function setDefaultSenderIdentity(
  instituteId: string,
  payload: SelectDefaultSenderPayload,
  options?: { signal?: AbortSignal }
): Promise<SenderDefault> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = selectDefaultSenderPayloadSchema.parse(payload)

  const { data } = await http.put(
    communicationInstitutePath(
      validInstituteId,
      "/communication/sender-identities/defaults"
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(senderDefaultSchema, data)
}
