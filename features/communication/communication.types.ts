export type CommunicationChannel = "in_app" | "email" | "sms" | "whatsapp"

export type CommunicationRecipientCategory =
  | "student"
  | "member"
  | "guardian"
  | "enquiry"

export type CommunicationCategory =
  | "announcement"
  | "enquiry"
  | "student"
  | "fees"
  | "attendance"
  | "academic"
  | "exam"
  | "website"
  | "communication"
  | "subscription"

export type AnnouncementStatus =
  | "draft"
  | "scheduled"
  | "published"
  | "withdrawn"
  | "archived"

export type CommunicationRequestStatus =
  | "draft"
  | "submitted"
  | "queued"
  | "scheduled"
  | "published"
  | "processing"
  | "completed"
  | "partially_completed"
  | "failed"
  | "cancelled"

export type DeliveryStatus =
  | "queued"
  | "processing"
  | "deferred"
  | "retry_scheduled"
  | "provider_accepted"
  | "delivered"
  | "failed"
  | "suppressed"
  | "cancelled"
  | "uncertain"

export type TemplateApprovalStatus =
  | "not_submitted"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "paused"
  | "revoked"

export type CommunicationPaginationParams = {
  limit?: number
  offset?: number
}

export type CommunicationPagination = {
  limit: number
  offset: number
  total: number
  has_more: boolean
}

export type CommunicationDataEnvelope<T> = {
  data: T
}

export type CommunicationErrorKind =
  | "permission_denied"
  | "subscription_required"
  | "entitlement_disabled"
  | "institute_unavailable"
  | "conflict"
  | "external_unavailable"
  | "service_unavailable"
  | "not_found"
  | "validation"
  | "unknown"

export type CommunicationRouteMeta = {
  id: string
  title: string
  href: string
  description: string
  /** Backend documentation source for this route's contract. */
  apiDoc: string
  /** Whether the backend requires an active institute subscription for this area. */
  requireSubscription: boolean
  /** Exact backend permission keys (omitted only for self-scoped membership routes). */
  anyPermissions?: readonly string[]
  /** Optional planned feature task identifier for status display. */
  note?: string
}
