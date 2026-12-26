import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  memberNotificationPreferencesSchema,
  updateMemberNotificationPreferencesPayloadSchema,
} from "./preferences.schema"
import type {
  MemberNotificationPreferences,
  UpdateMemberNotificationPreferencesPayload,
} from "./preferences.types"

export async function getMemberNotificationPreferences(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<MemberNotificationPreferences> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/members/me/communication-preferences"
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    memberNotificationPreferencesSchema,
    data
  )
}

export async function updateMemberNotificationPreferences(
  instituteId: string,
  payload: UpdateMemberNotificationPreferencesPayload,
  options?: { signal?: AbortSignal }
): Promise<MemberNotificationPreferences> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload =
    updateMemberNotificationPreferencesPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(
      validInstituteId,
      "/members/me/communication-preferences"
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    memberNotificationPreferencesSchema,
    data
  )
}
