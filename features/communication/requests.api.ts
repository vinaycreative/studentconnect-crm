import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import { communicationUuidSchema } from "./communication.schema"
import {
  cancelCommunicationRequestPayloadSchema,
  communicationCostEstimateResponseSchema,
  communicationPreviewPayloadSchema,
  communicationPreviewResponseSchema,
  communicationRequestRecordSchema,
  listCommunicationRequestsQuerySchema,
  listCommunicationRequestsResponseSchema,
  rescheduleCommunicationRequestPayloadSchema,
  submitCommunicationRequestPayloadSchema,
  submitCommunicationRequestResponseSchema,
} from "./requests.schema"
import type {
  CancelCommunicationRequestPayload,
  CommunicationCostEstimateResult,
  CommunicationPreviewPayload,
  CommunicationPreviewResult,
  CommunicationRequestRecord,
  ListCommunicationRequestsParams,
  ListCommunicationRequestsResult,
  RescheduleCommunicationRequestPayload,
  SubmitCommunicationRequestPayload,
  SubmitCommunicationRequestResult,
} from "./requests.types"

function validateRequestId(requestId: string): string {
  return communicationUuidSchema.parse(requestId)
}

export async function previewCommunication(
  instituteId: string,
  payload: CommunicationPreviewPayload,
  options?: { signal?: AbortSignal }
): Promise<CommunicationPreviewResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = communicationPreviewPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(validInstituteId, "/communication/preview"),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    communicationPreviewResponseSchema,
    data
  )
}

export async function estimateCommunicationCost(
  instituteId: string,
  payload: CommunicationPreviewPayload,
  options?: { signal?: AbortSignal }
): Promise<CommunicationCostEstimateResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = communicationPreviewPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/cost-estimate"
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    communicationCostEstimateResponseSchema,
    data
  )
}

export async function submitCommunicationRequest(
  instituteId: string,
  payload: SubmitCommunicationRequestPayload
): Promise<SubmitCommunicationRequestResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload =
    submitCommunicationRequestPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(validInstituteId, "/communication/requests"),
    validatedPayload,
    {
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    submitCommunicationRequestResponseSchema,
    data
  )
}

export async function listCommunicationRequests(
  instituteId: string,
  params?: ListCommunicationRequestsParams,
  options?: { signal?: AbortSignal }
): Promise<ListCommunicationRequestsResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = listCommunicationRequestsQuerySchema.parse(
    params ?? {}
  )

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/requests"),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    listCommunicationRequestsResponseSchema,
    data
  )
}

export async function getCommunicationRequest(
  instituteId: string,
  requestId: string,
  options?: { signal?: AbortSignal }
): Promise<CommunicationRequestRecord> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validRequestId = validateRequestId(requestId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/requests/${validRequestId}`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    communicationRequestRecordSchema,
    data
  )
}

export async function cancelCommunicationRequest(
  instituteId: string,
  requestId: string,
  payload?: CancelCommunicationRequestPayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validRequestId = validateRequestId(requestId)
  const validatedPayload = cancelCommunicationRequestPayloadSchema.parse(
    payload ?? {}
  )

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/requests/${validRequestId}/cancel`
    ),
    validatedPayload,
    {
      instituteId: validInstituteId,
    }
  )

  return data
}

export async function rescheduleCommunicationRequest(
  instituteId: string,
  requestId: string,
  payload: RescheduleCommunicationRequestPayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validRequestId = validateRequestId(requestId)
  const validatedPayload =
    rescheduleCommunicationRequestPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/requests/${validRequestId}/reschedule`
    ),
    validatedPayload,
    {
      instituteId: validInstituteId,
    }
  )

  return data
}
