import { instituteQueryKeys } from "@/features/institutes/keys"

import type { ListNotificationsParams } from "./notifications.types"

/**
 * Institute-scoped React Query keys for the Communication module.
 * All keys inherit `["institute", instituteId, "communication", ...]` so
 * institute switches purge and isolate every communication cache entry.
 */
export const communicationQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication"),
  notifications: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "notifications"),
  notificationsList: (
    instituteId: string | null | undefined,
    params?: ListNotificationsParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "communication", "notifications", "list", {
      limit: params?.limit ?? 30,
      offset: params?.offset ?? 0,
      read_status: params?.read_status ?? "all",
      notification_type: params?.notification_type ?? null,
    }),
  notificationsUnreadCount: (
    instituteId: string | null | undefined,
    notificationType?: string | null
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "notifications",
      "unread-count",
      notificationType ?? null
    ),
  announcements: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "announcements"),
  requests: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "requests"),
  deliveries: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "deliveries"),
  templates: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "templates"),
  settings: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "settings"),
  events: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "events"),
  reminders: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "reminders"),
  preferences: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "preferences"),
  providers: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "providers"),
  supportedProviders: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "providers",
      "supported"
    ),
  senders: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "senders"),
  entitlements: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "entitlements"),
  prices: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "prices"),
  usage: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "usage"),
  credits: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "credits"),
} as const
