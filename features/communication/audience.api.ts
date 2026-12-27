import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  audiencePreviewPayloadSchema,
  audiencePreviewResponseSchema,
} from "./audience.schema"
import type {
  AudiencePreviewPayload,
  AudiencePreviewResult,
} from "./audience.types"

/**
 * Stateless union-semantics audience resolution using
 * `POST /v1/institutes/:instituteId/communication/audience-preview`.
 *
 * Requires `communication.announcements.read`. Supports `student`, `member`,
 * and `guardian` categories (enquiry targeting uses `POST /communication/preview`
 * with composition in COM-FE-11/12).
 */
export async function previewAudience(
  instituteId: string,
  payload: AudiencePreviewPayload,
  options?: { signal?: AbortSignal }
): Promise<AudiencePreviewResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = audiencePreviewPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/audience-preview"
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(audiencePreviewResponseSchema, data)
}
