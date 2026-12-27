import type {
  AnnouncementStatus,
  CommunicationCategory,
  CommunicationChannel,
  CommunicationRecipientCategory,
  CommunicationRequestStatus,
  CommunicationRouteMeta,
  DeliveryStatus,
  TemplateApprovalStatus,
} from "./communication.types"

/**
 * Exact institute-facing permission keys documented under `docs/api/`.
 *
 * Contract gap: `docs/api/communication-credit-purchases.md` requires "the
 * purchase permission" for `POST /communication/credits/purchases`, `/verify`,
 * and `/reconcile`, without naming the exact key. Do not invent a permission
 * string here until backend documentation confirms it.
 */
export const COMMUNICATION_PERMISSIONS = {
  announcementsRead: "communication.announcements.read",
  announcementsManage: "communication.announcements.manage",
  announcementsPublish: "communication.announcements.publish",
  requestsRead: "communication.requests.read",
  requestsSend: "communication.requests.send",
  deliveriesRead: "communication.deliveries.read",
  deliveriesManage: "communication.deliveries.manage",
  settingsManage: "communication.settings.manage",
  consentManage: "communication.consent.manage",
  providersRead: "communication.providers.read",
  providersManage: "communication.providers.manage",
  templatesRead: "communication.templates.read",
  templatesManage: "communication.templates.manage",
  accountingRead: "communication.accounting.read",
  creditsRead: "communication.credits.read",
} as const

export type CommunicationPermission =
  (typeof COMMUNICATION_PERMISSIONS)[keyof typeof COMMUNICATION_PERMISSIONS]

export const COMMUNICATION_CHANNELS: readonly CommunicationChannel[] = [
  "in_app",
  "email",
  "sms",
  "whatsapp",
] as const

export const COMMUNICATION_RECIPIENT_CATEGORIES: readonly CommunicationRecipientCategory[] =
  ["student", "member", "guardian", "enquiry"] as const

export const COMMUNICATION_CATEGORIES: readonly CommunicationCategory[] = [
  "announcement",
  "enquiry",
  "student",
  "fees",
  "attendance",
  "academic",
  "exam",
  "website",
  "communication",
] as const

export const ANNOUNCEMENT_STATUSES: readonly AnnouncementStatus[] = [
  "draft",
  "scheduled",
  "published",
  "withdrawn",
  "archived",
] as const

export const COMMUNICATION_REQUEST_STATUSES: readonly CommunicationRequestStatus[] =
  [
    "draft",
    "submitted",
    "queued",
    "scheduled",
    "published",
    "processing",
    "completed",
    "partially_completed",
    "failed",
    "cancelled",
  ] as const

export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [
  "queued",
  "processing",
  "deferred",
  "retry_scheduled",
  "provider_accepted",
  "delivered",
  "failed",
  "suppressed",
  "cancelled",
  "uncertain",
] as const

export const TEMPLATE_APPROVAL_STATUSES: readonly TemplateApprovalStatus[] = [
  "not_submitted",
  "pending_approval",
  "approved",
  "rejected",
  "paused",
  "revoked",
] as const

export const COMMUNICATION_OVERVIEW_PERMISSIONS = [
  COMMUNICATION_PERMISSIONS.requestsRead,
  COMMUNICATION_PERMISSIONS.requestsSend,
  COMMUNICATION_PERMISSIONS.announcementsRead,
  COMMUNICATION_PERMISSIONS.announcementsManage,
  COMMUNICATION_PERMISSIONS.announcementsPublish,
  COMMUNICATION_PERMISSIONS.settingsManage,
  COMMUNICATION_PERMISSIONS.templatesRead,
  COMMUNICATION_PERMISSIONS.templatesManage,
  COMMUNICATION_PERMISSIONS.deliveriesRead,
  COMMUNICATION_PERMISSIONS.deliveriesManage,
] as const

export const COMMUNICATION_SETTINGS_ACCESS_PERMISSIONS = [
  COMMUNICATION_PERMISSIONS.settingsManage,
  COMMUNICATION_PERMISSIONS.providersRead,
  COMMUNICATION_PERMISSIONS.providersManage,
] as const

export const COMMUNICATION_USAGE_ACCESS_PERMISSIONS = [
  COMMUNICATION_PERMISSIONS.accountingRead,
  COMMUNICATION_PERMISSIONS.creditsRead,
  COMMUNICATION_PERMISSIONS.requestsRead,
] as const

export const COMMUNICATION_ROUTES = {
  overview: {
    id: "overview",
    title: "Overview",
    href: "/communication",
    description:
      "Central workspace for institute messages, announcements, automations, templates, and delivery history.",
    apiDoc: "docs/api/communication-overview.md",
    requireSubscription: true,
    anyPermissions: COMMUNICATION_OVERVIEW_PERMISSIONS,
  },
  messages: {
    id: "messages",
    title: "Messages",
    href: "/communication/messages",
    description:
      "Individual and bulk communication requests, audience previews, cost estimates, and scheduled sends.",
    apiDoc: "docs/api/communication-requests.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.requestsRead,
      COMMUNICATION_PERMISSIONS.requestsSend,
    ],
  },
  announcements: {
    id: "announcements",
    title: "Announcements",
    href: "/communication/announcements",
    description:
      "Draft, schedule, publish, withdraw, and manage institute announcements.",
    apiDoc: "docs/api/announcements.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.announcementsRead,
      COMMUNICATION_PERMISSIONS.announcementsManage,
      COMMUNICATION_PERMISSIONS.announcementsPublish,
    ],
  },
  automations: {
    id: "automations",
    title: "Automations",
    href: "/communication/automations",
    description:
      "Configure supported communication event policies and scheduled reminder rules.",
    apiDoc: "docs/api/communication-settings-consent.md",
    requireSubscription: true,
    anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
    note: "Backed by event and reminder policies; scheduler runtime is disabled by default on the backend.",
  },
  templates: {
    id: "templates",
    title: "Templates",
    href: "/communication/templates",
    description:
      "Manage system template customizations, versions, previews, and provider approval records.",
    apiDoc: "docs/api/communication-templates.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.templatesRead,
      COMMUNICATION_PERMISSIONS.templatesManage,
    ],
  },
  deliveries: {
    id: "deliveries",
    title: "Delivery History",
    href: "/communication/deliveries",
    description:
      "Monitor masked external delivery records, attempt history, retries, and reconciliation requests.",
    apiDoc: "docs/api/communication-deliveries.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.deliveriesRead,
      COMMUNICATION_PERMISSIONS.deliveriesManage,
    ],
    note: "External dispatch remains disabled on the backend; only simulated execution is permitted outside production.",
  },
} as const satisfies Record<string, CommunicationRouteMeta>

export const COMMUNICATION_SETTINGS_ROUTES = {
  hub: {
    id: "settings-hub",
    title: "Communication settings",
    href: "/settings/communication",
    description:
      "Manage channels, providers, sender identities, and personal notification preferences.",
    apiDoc: "docs/api/communication-settings-consent.md",
    requireSubscription: true,
    anyPermissions: COMMUNICATION_SETTINGS_ACCESS_PERMISSIONS,
  },
  channels: {
    id: "settings-channels",
    title: "Channels",
    href: "/settings/communication/channels",
    description:
      "Configure enabled channels, category rules, guardian targeting, and quiet hours.",
    apiDoc: "docs/api/communication-settings-consent.md",
    requireSubscription: true,
    anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
  },
  policies: {
    id: "settings-policies",
    title: "Institute policies",
    href: "/settings/communication/policies",
    description:
      "Manage institute-wide communication categories, guardian targeting, and quiet hours.",
    apiDoc: "docs/api/communication-settings-consent.md",
    requireSubscription: true,
    anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
  },
  providers: {
    id: "settings-providers",
    title: "Providers",
    href: "/settings/communication/providers",
    description:
      "Select StudentConnect-managed providers or configure institute-owned provider credentials.",
    apiDoc: "docs/api/communication-providers.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.providersRead,
      COMMUNICATION_PERMISSIONS.providersManage,
    ],
  },
  senders: {
    id: "settings-senders",
    title: "Sender identities",
    href: "/settings/communication/senders",
    description:
      "Manage email, SMS, and WhatsApp sender identities, verification state, and channel defaults.",
    apiDoc: "docs/api/communication-senders.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.providersRead,
      COMMUNICATION_PERMISSIONS.providersManage,
    ],
  },
  preferences: {
    id: "settings-preferences",
    title: "Preferences",
    href: "/settings/communication/preferences",
    description:
      "Manage your own channel, category, and consent preferences for this institute.",
    apiDoc: "docs/api/communication-settings-consent.md",
    requireSubscription: false,
    note: "Self-scoped to the authenticated institute member; no permission key or active subscription is required.",
  },
} as const satisfies Record<string, CommunicationRouteMeta>

export const COMMUNICATION_USAGE_ROUTES = {
  usage: {
    id: "usage-allowances",
    title: "Usage & allowances",
    href: "/settings/communication/usage",
    description:
      "Review channel allowances, effective subscription entitlements, and monthly usage periods.",
    apiDoc: "docs/api/communication-accounting.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.accountingRead,
      COMMUNICATION_PERMISSIONS.requestsRead,
    ],
  },
  pricing: {
    id: "usage-pricing",
    title: "Channel pricing",
    href: "/settings/communication/pricing",
    description:
      "Inspect effective managed-provider selling prices and institute-owned billing responsibility.",
    apiDoc: "docs/api/communication-pricing.md",
    requireSubscription: true,
    anyPermissions: [COMMUNICATION_PERMISSIONS.requestsRead],
  },
  credits: {
    id: "usage-credits",
    title: "Credit purchases",
    href: "/settings/communication/credits",
    description:
      "Review prepaid communication credit purchases and checkout verification status.",
    apiDoc: "docs/api/communication-credit-purchases.md",
    requireSubscription: true,
    anyPermissions: [COMMUNICATION_PERMISSIONS.creditsRead],
    note: "Read-only permission is documented as communication.credits.read. The backend purchase-initialization permission key is not yet named in docs/api/communication-credit-purchases.md.",
  },
  transactions: {
    id: "usage-transactions",
    title: "Transactions",
    href: "/settings/communication/transactions",
    description:
      "Inspect the derived prepaid credit balance and immutable INR micro-paise ledger.",
    apiDoc: "docs/api/communication-accounting.md",
    requireSubscription: true,
    anyPermissions: [
      COMMUNICATION_PERMISSIONS.accountingRead,
      COMMUNICATION_PERMISSIONS.creditsRead,
    ],
  },
} as const satisfies Record<string, CommunicationRouteMeta>

export const ALL_COMMUNICATION_NAV_ROUTES = [
  COMMUNICATION_ROUTES.overview,
  COMMUNICATION_ROUTES.messages,
  COMMUNICATION_ROUTES.announcements,
  COMMUNICATION_ROUTES.automations,
  COMMUNICATION_ROUTES.templates,
  COMMUNICATION_ROUTES.deliveries,
] as const

export const DEFAULT_COMMUNICATION_PAGE_LIMIT = 20
export const MAX_COMMUNICATION_PAGE_LIMIT = 100
