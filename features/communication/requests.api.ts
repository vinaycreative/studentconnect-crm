import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  communicationPreviewPayloadSchema,
  communicationPreviewResponseSchema,
} from "./requests.schema"
import type {
  CommunicationPreviewPayload,
  CommunicationPreviewResult,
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
