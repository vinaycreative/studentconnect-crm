import { HttpError, http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import { communicationSettingsSchema } from "./channel-settings.schema"
import type { CommunicationSettings } from "./channel-settings.types"
import { communicationUuidSchema } from "./communication.schema"
import {
  recordStudentConsentPayloadSchema,
  studentConsentQuerySchema,
  studentConsentResponseSchema,
  updateInstitutePoliciesPayloadSchema,
} from "./policies-consent.schema"
import type {
  RecordStudentConsentPayload,
  StudentConsentQuery,
  StudentConsentResponse,
  UpdateInstitutePoliciesPayload,
} from "./policies-consent.types"

function validateStudentId(studentId: string): string {
  try {
    return communicationUuidSchema.parse(studentId)
  } catch {
    throw new HttpError("Student ID must be a valid UUID.", {
      code: "VALIDATION_ERROR",
    })
  }
}

export async function updateInstituteCommunicationPolicies(
  instituteId: string,
  payload: UpdateInstitutePoliciesPayload,
  options?: { signal?: AbortSignal }
): Promise<CommunicationSettings> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = updateInstitutePoliciesPayloadSchema.parse(payload)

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

export async function getStudentCommunicationConsent(
  instituteId: string,
  studentId: string,
  query: StudentConsentQuery,
  options?: { signal?: AbortSignal }
): Promise<StudentConsentResponse> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validStudentId = validateStudentId(studentId)
  const parsedQuery = studentConsentQuerySchema.parse(query)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/students/${validStudentId}/communication-consent`
    ),
    {
      params: parsedQuery,
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(studentConsentResponseSchema, data)
}

export async function recordStudentCommunicationConsent(
  instituteId: string,
  studentId: string,
  payload: RecordStudentConsentPayload,
  options?: { signal?: AbortSignal }
): Promise<StudentConsentResponse> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validStudentId = validateStudentId(studentId)
  const validatedPayload = recordStudentConsentPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(
      validInstituteId,
      `/students/${validStudentId}/communication-consent`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(studentConsentResponseSchema, data)
}
