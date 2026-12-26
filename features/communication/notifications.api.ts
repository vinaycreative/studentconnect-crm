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
  listNotificationsParamsSchema,
  listNotificationsResponseSchema,
  markAllNotificationsReadResponseSchema,
  markNotificationReadResponseSchema,
  markNotificationsReadPayloadSchema,
  markNotificationsReadResponseSchema,
  unreadNotificationCountResponseSchema,
} from "./notifications.schema"
import type {
  ListNotificationsParams,
  ListNotificationsResult,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  MarkNotificationsReadResult,
  UnreadNotificationCountResult,
} from "./notifications.types"

function validateNotificationId(notificationId: string): string {
  try {
    return communicationUuidSchema.parse(notificationId)
  } catch {
    throw new HttpError("Notification ID must be a valid UUID.", {
      code: "VALIDATION_ERROR",
    })
  }
}

export async function listNotifications(
  instituteId: string,
  params?: ListNotificationsParams,
  options?: { signal?: AbortSignal }
): Promise<ListNotificationsResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const parsedParams = listNotificationsParamsSchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/notifications"),
    {
      params: buildCommunicationQueryParams(parsedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listNotificationsResponseSchema, data)
}

export async function getUnreadNotificationCount(
  instituteId: string,
  params?: { notification_type?: string },
  options?: { signal?: AbortSignal }
): Promise<UnreadNotificationCountResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const notificationType = params?.notification_type?.trim()
  const queryParams =
    notificationType && notificationType.length > 0
      ? { notification_type: notificationType }
      : undefined

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/notifications/unread-count"),
    {
      params: queryParams,
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    unreadNotificationCountResponseSchema,
    data
  )
}

export async function markNotificationRead(
  instituteId: string,
  notificationId: string,
  options?: { signal?: AbortSignal }
): Promise<MarkNotificationReadResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validNotificationId = validateNotificationId(notificationId)

  const { data } = await http.patch(
    communicationInstitutePath(
      validInstituteId,
      `/notifications/${validNotificationId}/read`
    ),
    undefined,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    markNotificationReadResponseSchema,
    data
  )
}

export async function markNotificationsRead(
  instituteId: string,
  notificationIds: readonly string[],
  options?: { signal?: AbortSignal }
): Promise<MarkNotificationsReadResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const payload = markNotificationsReadPayloadSchema.parse({
    notification_ids: notificationIds,
  })

  const { data } = await http.post(
    communicationInstitutePath(validInstituteId, "/notifications/read"),
    payload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    markNotificationsReadResponseSchema,
    data
  )
}

export async function markAllNotificationsRead(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<MarkAllNotificationsReadResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.post(
    communicationInstitutePath(validInstituteId, "/notifications/read-all"),
    undefined,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    markAllNotificationsReadResponseSchema,
    data
  )
}
