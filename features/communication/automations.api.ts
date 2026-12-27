import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  eventsPolicyResponseSchema,
  patchEventsPolicyPayloadSchema,
  putRemindersPolicyPayloadSchema,
  remindersPolicyResponseSchema,
} from "./automations.schema"
import type {
  EventsPolicyResponse,
  PatchEventsPolicyPayload,
  PutRemindersPolicyPayload,
  RemindersPolicyResponse,
} from "./automations.types"

export async function getCommunicationEvents(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<EventsPolicyResponse> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/events"),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(eventsPolicyResponseSchema, data)
}

export async function patchCommunicationEvents(
  instituteId: string,
  payload: PatchEventsPolicyPayload
): Promise<EventsPolicyResponse> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = patchEventsPolicyPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(validInstituteId, "/communication/events"),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(eventsPolicyResponseSchema, data)
}

export async function getCommunicationReminders(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<RemindersPolicyResponse> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/reminders"),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(remindersPolicyResponseSchema, data)
}

export async function putCommunicationReminders(
  instituteId: string,
  payload: PutRemindersPolicyPayload
): Promise<RemindersPolicyResponse> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = putRemindersPolicyPayloadSchema.parse(payload)

  const { data } = await http.put(
    communicationInstitutePath(validInstituteId, "/communication/reminders"),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(remindersPolicyResponseSchema, data)
}
