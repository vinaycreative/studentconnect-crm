import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  communicationCostEstimateResponseSchema,
  communicationPreviewPayloadSchema,
  communicationPreviewResponseSchema,
  submitCommunicationRequestPayloadSchema,
  submitCommunicationRequestResponseSchema,
} from "./requests.schema"
import type {
  CommunicationCostEstimateResult,
  CommunicationPreviewPayload,
  CommunicationPreviewResult,
  SubmitCommunicationRequestPayload,
  SubmitCommunicationRequestResult,
} from "./requests.types"

/**
 * Side-effect-free individual or bulk communication preview via
 * `POST /v1/institutes/:instituteId/communication/preview`.
 *
 * Requires `communication.requests.read` (and `student.enquiries.read` or
 * `.manage` when targeting enquiries). Never submits requests, reserves funds,
 * or creates delivery records.
 */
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

/**
 * Read-only communication cost estimate via
 * `POST /v1/institutes/:instituteId/communication/cost-estimate`.
 *
 * Requires `communication.requests.read`. Reserves no allowance or credits.
 */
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

/**
 * Transactional, idempotent individual or bulk communication submission via
 * `POST /v1/institutes/:instituteId/communication/requests`.
 *
 * Requires `communication.requests.send`. Never auto-retry with a new
 * idempotency key after an ambiguous network failure.
 */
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
