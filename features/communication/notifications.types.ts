import type { z } from "zod"

import type {
  crmNotificationSchema,
  listNotificationsParamsSchema,
  listNotificationsResponseSchema,
  markAllNotificationsReadResponseSchema,
  markNotificationReadResponseSchema,
  markNotificationsReadResponseSchema,
  notificationReadStatusSchema,
  unreadNotificationCountResponseSchema,
} from "./notifications.schema"

export type NotificationReadStatus = z.infer<typeof notificationReadStatusSchema>

export type ListNotificationsParams = z.input<typeof listNotificationsParamsSchema>

export type CrmNotification = z.output<typeof crmNotificationSchema>

export type ListNotificationsResult = z.output<typeof listNotificationsResponseSchema>

export type UnreadNotificationCountResult = z.output<
  typeof unreadNotificationCountResponseSchema
>

export type MarkNotificationReadResult = z.output<
  typeof markNotificationReadResponseSchema
>

export type MarkNotificationsReadResult = z.output<
  typeof markNotificationsReadResponseSchema
>

export type MarkAllNotificationsReadResult = z.output<
  typeof markAllNotificationsReadResponseSchema
>
