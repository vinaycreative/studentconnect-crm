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
  announcementsList: (
    instituteId: string | null | undefined,
    params?: {
      limit?: number
      offset?: number
      status?: string
      include_archived?: string
      priority?: string
      from?: string
      to?: string
    }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "announcements",
      "list",
      {
        limit: params?.limit ?? 20,
        offset: params?.offset ?? 0,
        status: params?.status ?? null,
        include_archived: params?.include_archived ?? "false",
        priority: params?.priority ?? null,
        from: params?.from ?? null,
        to: params?.to ?? null,
      }
    ),
  announcementDetail: (
    instituteId: string | null | undefined,
    announcementId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "announcements",
      "detail",
      announcementId ?? null
    ),
  requests: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "requests"),
  requestsList: (
    instituteId: string | null | undefined,
    params?: {
      request_type?: string
      category?: string
      channel?: string
      status?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(instituteId, "communication", "requests", "list", {
      request_type: params?.request_type ?? null,
      category: params?.category ?? null,
      channel: params?.channel ?? null,
      status: params?.status ?? null,
      from: params?.from ?? null,
      to: params?.to ?? null,
      limit: params?.limit ?? 20,
      offset: params?.offset ?? 0,
    }),
  requestDetail: (
    instituteId: string | null | undefined,
    requestId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "requests",
      "detail",
      requestId ?? null
    ),
  deliveries: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "deliveries"),
  deliveriesList: (
    instituteId: string | null | undefined,
    params?: {
      request_id?: string
      channel?: string
      provider?: string
      status?: string
      recipient_type?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "deliveries",
      "list",
      {
        request_id: params?.request_id ?? null,
        channel: params?.channel ?? null,
        provider: params?.provider ?? null,
        status: params?.status ?? null,
        recipient_type: params?.recipient_type ?? null,
        from: params?.from ?? null,
        to: params?.to ?? null,
        limit: params?.limit ?? 20,
        offset: params?.offset ?? 0,
      }
    ),
  deliveryDetail: (
    instituteId: string | null | undefined,
    deliveryId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "deliveries",
      "detail",
      deliveryId ?? null
    ),
  deliveryAttempts: (
    instituteId: string | null | undefined,
    deliveryId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "deliveries",
      "attempts",
      deliveryId ?? null
    ),
  deliveryEvents: (
    instituteId: string | null | undefined,
    deliveryId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "deliveries",
      "events",
      deliveryId ?? null
    ),
  templates: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "templates"),
  templatesList: (
    instituteId: string | null | undefined,
    params?: {
      template_key?: string
      category?: string
      channel?: string
      language?: string
      status?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(instituteId, "communication", "templates", "list", {
      template_key: params?.template_key ?? null,
      category: params?.category ?? null,
      channel: params?.channel ?? null,
      language: params?.language ?? null,
      status: params?.status ?? null,
      limit: params?.limit ?? 20,
      offset: params?.offset ?? 0,
    }),
  templateDetail: (
    instituteId: string | null | undefined,
    templateId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "templates",
      "detail",
      templateId ?? null
    ),
  templateVariables: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "templates",
      "variables"
    ),
  templateApprovals: (
    instituteId: string | null | undefined,
    templateId?: string | null
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "templates",
      "approvals",
      templateId ?? null
    ),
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
  priceLookup: (
    instituteId: string | null | undefined,
    params: {
      channel: string
      category: string
      billable_unit: string
      destination_country?: string
      effective_at?: string
    }
  ) =>
    instituteQueryKeys.scoped(instituteId, "communication", "prices", "lookup", {
      channel: params.channel,
      category: params.category,
      billable_unit: params.billable_unit,
      destination_country: params.destination_country ?? null,
      effective_at: params.effective_at ?? null,
    }),
  usage: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "usage"),
  usageList: (
    instituteId: string | null | undefined,
    params?: {
      channel?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(instituteId, "communication", "usage", "list", {
      channel: params?.channel ?? null,
      from: params?.from ?? null,
      to: params?.to ?? null,
      limit: params?.limit ?? 50,
      offset: params?.offset ?? 0,
    }),
  credits: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "credits"),
  creditsBalance: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "communication", "credits", "balance"),
  creditsLedger: (
    instituteId: string | null | undefined,
    params?: {
      type?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }
  ) =>
    instituteQueryKeys.scoped(instituteId, "communication", "credits", "ledger", {
      type: params?.type ?? null,
      from: params?.from ?? null,
      to: params?.to ?? null,
      limit: params?.limit ?? 25,
      offset: params?.offset ?? 0,
    }),
  creditsPurchases: (
    instituteId: string | null | undefined,
    params?: { limit?: number; offset?: number }
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "credits",
      "purchases",
      {
        limit: params?.limit ?? 25,
        offset: params?.offset ?? 0,
      }
    ),
  creditsPurchaseDetail: (
    instituteId: string | null | undefined,
    purchaseId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "communication",
      "credits",
      "purchases",
      "detail",
      purchaseId ?? null
    ),
} as const
