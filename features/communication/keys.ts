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
  managedProviders: (
    instituteId: string | null | undefined,
    params?: { channel?: string; provider?: string; limit?: number; offset?: number }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "providers",
      "managed",
      {
        channel: params?.channel ?? null,
        provider: params?.provider ?? null,
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      }
    ),
  instituteProviders: (
    instituteId: string | null | undefined,
    params?: {
      channel?: string
      provider?: string
      status?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "providers",
      "institute",
      {
        channel: params?.channel ?? null,
        provider: params?.provider ?? null,
        status: params?.status ?? null,
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      }
    ),
  senders: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "senders"),
  availableSenders: (
    instituteId: string | null | undefined,
    params?: {
      channel?: string
      provider_config_id?: string
      verification_status?: string
      activation_status?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "senders",
      "available",
      {
        channel: params?.channel ?? null,
        provider_config_id: params?.provider_config_id ?? null,
        verification_status: params?.verification_status ?? null,
        activation_status: params?.activation_status ?? null,
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      }
    ),
  instituteSenders: (
    instituteId: string | null | undefined,
    params?: {
      channel?: string
      provider_config_id?: string
      verification_status?: string
      activation_status?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "senders",
      "institute",
      {
        channel: params?.channel ?? null,
        provider_config_id: params?.provider_config_id ?? null,
        verification_status: params?.verification_status ?? null,
        activation_status: params?.activation_status ?? null,
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      }
    ),
  senderDefaults: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "senders",
      "defaults"
    ),
  studentConsent: (
    instituteId: string | null | undefined,
    studentId: string | null | undefined,
    channel?: string,
    category?: string
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "student-consent",
      studentId ?? null,
      channel ?? null,
      category ?? null
    ),
  entitlements: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "entitlements"),
  prices: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "prices"),
  usage: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "usage"),
  credits: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "credits"),
} as const
