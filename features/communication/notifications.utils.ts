import { format, formatDistanceStrict, isValid, parseISO } from "date-fns"

import { communicationUuidSchema } from "./communication.schema"

/**
 * Resolves a validated internal CRM destination from a backend notification's
 * structured `action_data` payload.
 *
 * Only resource types verified in backend notification emitters and existing
 * CRM routes are mapped. External URLs, executable values, and unsupported
 * actions are rejected and return `null`.
 */
export function resolveNotificationDestination(
  actionData: Record<string, unknown> | null | undefined,
  notificationType?: string | null
): string | null {
  if (!actionData || typeof actionData !== "object") {
    return null
  }

  const resourceType = actionData.resource_type
  const action = actionData.action
  const rawResourceId = actionData.resource_id

  if (typeof resourceType !== "string" || action !== "view") {
    return null
  }

  const parsedId =
    typeof rawResourceId === "string"
      ? communicationUuidSchema.safeParse(rawResourceId)
      : null
  const resourceId = parsedId?.success ? parsedId.data : null

  switch (resourceType) {
    case "institute_member_invitation":
      return "/members"
    case "enquiry":
    case "student_enquiry":
    case "student_enquiry_followup":
      return "/enquiries"
    case "student":
      return resourceId ? `/students/${resourceId}` : "/students"
    case "student_enrollment":
      return "/admissions"
    case "student_batch_assignment":
      return "/batches"
    case "fee_agreement":
    case "fee_installment":
      return "/fees"
    case "academic_exam":
      return resourceId ? `/examinations/${resourceId}` : "/examinations"
    case "academic_exam_result":
    case "academic_exam_reward":
      return "/examinations"
    case "academic_material":
      return "/materials"
    case "academic_assignment":
      return "/assignments"
    case "academic_lecture":
      return "/lectures"
    case "academic_holiday":
      return "/holidays"
    case "student_achievement":
      return "/achievements"
    case "institute_website":
      return "/website"
    case "platform_subscription":
      return "/settings/subscription"
    case "communication_credit_purchase":
    case "communication_credit_ledger":
      return "/communication/settings/usage/credits"
    case "communication_provider_config":
      return "/communication/settings/channels/providers"
    case "announcement":
      return "/communication/announcements"
    case "communication_request":
      return notificationType === "communication.delivery_terminal_failure"
        ? "/communication/history"
        : "/communication/messages"
    default:
      return null
  }
}

export function getNotificationActionLabel(
  actionData: Record<string, unknown> | null | undefined,
  notificationType?: string | null
): string {
  const resourceType = getNotificationResourceType(actionData)
  switch (resourceType) {
    case "enquiry":
    case "student_enquiry":
    case "student_enquiry_followup":
      return "View enquiry"
    case "student":
      return "View student"
    case "student_enrollment":
      return "View admission"
    case "student_batch_assignment":
      return "View batch"
    case "fee_agreement":
    case "fee_installment":
      return "View fees"
    case "platform_subscription":
      return notificationType?.includes("expired") ||
        notificationType?.includes("expiring")
        ? "Renew subscription"
        : "View subscription"
    case "communication_credit_purchase":
    case "communication_credit_ledger":
      return "View credits"
    case "communication_provider_config":
      return "View providers"
    case "communication_request":
      return notificationType === "communication.delivery_terminal_failure"
        ? "View history"
        : "View message"
    case "announcement":
      return "View announcement"
    case "institute_website":
      return "View website"
    case "academic_exam":
    case "academic_exam_result":
    case "academic_exam_reward":
      return "View exam"
    case "academic_assignment":
      return "View assignment"
    case "academic_material":
      return "View material"
    case "academic_lecture":
      return "View lecture"
    case "academic_holiday":
      return "View holiday"
    case "institute_member_invitation":
      return "View members"
    case "student_achievement":
      return "View achievements"
    default:
      return "Open"
  }
}

export function formatUnreadNotificationBadge(count: number): string {
  if (count <= 0) {
    return ""
  }
  return count > 99 ? "99+" : String(count)
}

export function formatNotificationTimestamp(
  value: string,
  now: Date = new Date()
): string {
  const parsed = parseISO(value)
  if (!isValid(parsed)) {
    return ""
  }

  const diffMs = now.getTime() - parsed.getTime()
  if (diffMs < 0 || diffMs < 60_000) {
    return "Just now"
  }

  if (diffMs < 7 * 24 * 60 * 60 * 1000) {
    return formatDistanceStrict(parsed, now, { addSuffix: true })
  }

  return format(parsed, "MMM d, yyyy")
}

export function getNotificationResourceType(
  actionData: Record<string, unknown> | null | undefined
): string | null {
  if (!actionData || typeof actionData !== "object") {
    return null
  }
  return typeof actionData.resource_type === "string"
    ? actionData.resource_type
    : null
}
