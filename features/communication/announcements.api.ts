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
  announcementDetailSchema,
  cancelAnnouncementSchedulePayloadSchema,
  correctAnnouncementPayloadSchema,
  createAnnouncementPayloadSchema,
  listAnnouncementsQuerySchema,
  listAnnouncementsResponseSchema,
  publishAnnouncementPayloadSchema,
  scheduleAnnouncementPayloadSchema,
  updateAnnouncementPayloadSchema,
  withdrawAnnouncementPayloadSchema,
} from "./announcements.schema"
import type {
  AnnouncementDetail,
  CancelAnnouncementSchedulePayload,
  CorrectAnnouncementPayload,
  CreateAnnouncementPayload,
  ListAnnouncementsParams,
  ListAnnouncementsResult,
  PublishAnnouncementPayload,
  ScheduleAnnouncementPayload,
  UpdateAnnouncementPayload,
  WithdrawAnnouncementPayload,
} from "./announcements.types"

function validateAnnouncementId(id: string): string {
  return communicationUuidSchema.parse(id)
}

export async function listAnnouncements(
  instituteId: string,
  params?: ListAnnouncementsParams,
  options?: { signal?: AbortSignal }
): Promise<ListAnnouncementsResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = listAnnouncementsQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/announcements"),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listAnnouncementsResponseSchema, data)
}

export async function getAnnouncementDetail(
  instituteId: string,
  announcementId: string,
  options?: { signal?: AbortSignal }
): Promise<AnnouncementDetail> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, `/announcements/${validId}`),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(announcementDetailSchema, data)
}

export async function createAnnouncement(
  instituteId: string,
  payload: CreateAnnouncementPayload
): Promise<AnnouncementDetail> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = createAnnouncementPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(validInstituteId, "/announcements"),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(announcementDetailSchema, data)
}

export async function updateAnnouncement(
  instituteId: string,
  announcementId: string,
  payload: UpdateAnnouncementPayload
): Promise<AnnouncementDetail> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)
  const validatedPayload = updateAnnouncementPayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(validInstituteId, `/announcements/${validId}`),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(announcementDetailSchema, data)
}

export async function deleteAnnouncementDraft(
  instituteId: string,
  announcementId: string
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)

  const { data } = await http.delete(
    communicationInstitutePath(validInstituteId, `/announcements/${validId}`),
    { instituteId: validInstituteId }
  )

  return data
}

export async function scheduleAnnouncement(
  instituteId: string,
  announcementId: string,
  payload: ScheduleAnnouncementPayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)
  const validatedPayload = scheduleAnnouncementPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/announcements/${validId}/schedule`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return data
}

export async function cancelAnnouncementSchedule(
  instituteId: string,
  announcementId: string,
  payload?: CancelAnnouncementSchedulePayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)
  const validatedPayload = cancelAnnouncementSchedulePayloadSchema.parse(
    payload ?? {}
  )

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/announcements/${validId}/cancel-schedule`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return data
}

export async function publishAnnouncement(
  instituteId: string,
  announcementId: string,
  payload?: PublishAnnouncementPayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)
  const validatedPayload = publishAnnouncementPayloadSchema.parse(
    payload ?? {}
  )

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/announcements/${validId}/publish`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return data
}

export async function withdrawAnnouncement(
  instituteId: string,
  announcementId: string,
  payload?: WithdrawAnnouncementPayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)
  const validatedPayload = withdrawAnnouncementPayloadSchema.parse(
    payload ?? {}
  )

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/announcements/${validId}/withdraw`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return data
}

export async function correctAnnouncement(
  instituteId: string,
  announcementId: string,
  payload?: CorrectAnnouncementPayload
): Promise<AnnouncementDetail> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)
  const validatedPayload = correctAnnouncementPayloadSchema.parse(
    payload ?? {}
  )

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/announcements/${validId}/correct`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(announcementDetailSchema, data)
}

export async function archiveAnnouncement(
  instituteId: string,
  announcementId: string
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateAnnouncementId(announcementId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/announcements/${validId}/archive`
    ),
    {},
    { instituteId: validInstituteId }
  )

  return data
}
