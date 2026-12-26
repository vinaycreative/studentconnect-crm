import { z } from "zod"

import { communicationPaginationSchema, communicationUuidSchema } from "./communication.schema"

export const NOTIFICATION_READ_STATUSES = ["all", "read", "unread"] as const

export const notificationReadStatusSchema = z.enum(NOTIFICATION_READ_STATUSES)

export const listNotificationsParamsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
  read_status: notificationReadStatusSchema.default("all"),
  notification_type: z.string().trim().min(1).max(80).optional(),
})

export const crmNotificationActionDataSchema = z.record(z.string(), z.unknown())

export const crmNotificationSchema = z.object({
  id: communicationUuidSchema,
  institute_id: communicationUuidSchema,
  member_id: communicationUuidSchema,
  notification_type: z.string().min(1).max(80),
  title: z.string(),
  message: z.string(),
  action_data: crmNotificationActionDataSchema.default({}),
  read_at: z.string().nullable(),
  created_at: z.string(),
  expires_at: z.string().nullable(),
})

export const listNotificationsResponseSchema = z.object({
  notifications: z.array(crmNotificationSchema),
  pagination: communicationPaginationSchema,
})

export const unreadNotificationCountResponseSchema = z.object({
  unread_count: z.number().int().min(0),
})

export const markNotificationReadResponseSchema = z.object({
  id: communicationUuidSchema,
  read_at: z.string(),
})

export const markNotificationsReadPayloadSchema = z.object({
  notification_ids: z.array(communicationUuidSchema).min(1).max(100),
})

export const markNotificationsReadResponseSchema = z.object({
  updated_count: z.number().int().min(0),
  notifications: z.array(markNotificationReadResponseSchema),
})

export const markAllNotificationsReadResponseSchema = z.object({
  updated_count: z.number().int().min(0),
})
