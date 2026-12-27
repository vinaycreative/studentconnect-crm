import type { z } from "zod"

import type {
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_RECIPIENT_CATEGORIES,
  announcementDetailSchema,
  announcementRecordSchema,
  announcementTargetSchema,
  cancelAnnouncementSchedulePayloadSchema,
  correctAnnouncementPayloadSchema,
  createAnnouncementPayloadSchema,
  listAnnouncementsResponseSchema,
  publishAnnouncementPayloadSchema,
  scheduleAnnouncementPayloadSchema,
  updateAnnouncementPayloadSchema,
  withdrawAnnouncementPayloadSchema,
} from "./announcements.schema"
import type { AnnouncementStatus, CommunicationChannel } from "./communication.types"

export type AnnouncementPriority = (typeof ANNOUNCEMENT_PRIORITIES)[number]

export type AnnouncementRecipientCategory =
  (typeof ANNOUNCEMENT_RECIPIENT_CATEGORIES)[number]

export type AnnouncementTarget = z.output<typeof announcementTargetSchema>

export type AnnouncementRecord = z.output<typeof announcementRecordSchema>

export type AnnouncementDetail = z.output<typeof announcementDetailSchema>

export type ListAnnouncementsParams = {
  limit?: number
  offset?: number
  status?: AnnouncementStatus
  include_archived?: "true" | "false"
  priority?: AnnouncementPriority
  from?: string
  to?: string
}

export type ListAnnouncementsResult = z.output<
  typeof listAnnouncementsResponseSchema
>

export type CreateAnnouncementPayload = z.input<
  typeof createAnnouncementPayloadSchema
>

export type UpdateAnnouncementPayload = z.input<
  typeof updateAnnouncementPayloadSchema
>

export type ScheduleAnnouncementPayload = z.input<
  typeof scheduleAnnouncementPayloadSchema
>

export type CancelAnnouncementSchedulePayload = z.input<
  typeof cancelAnnouncementSchedulePayloadSchema
>

export type WithdrawAnnouncementPayload = z.input<
  typeof withdrawAnnouncementPayloadSchema
>

export type CorrectAnnouncementPayload = z.input<
  typeof correctAnnouncementPayloadSchema
>

export type PublishAnnouncementPayload = z.input<
  typeof publishAnnouncementPayloadSchema
>

export type AnnouncementFormChannels = CommunicationChannel[]
