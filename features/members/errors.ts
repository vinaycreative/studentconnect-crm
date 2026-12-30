import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const MEMBER_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "PRIVILEGE_ESCALATION",
  "OWNER_PROTECTED",
  "OWNER_BRANCH_ACCESS_PROTECTED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
])

export function isMemberPermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      MEMBER_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getMemberErrorMessage(
  error: unknown,
  fallback = "Unable to complete member action.",
): string {
  if (!(error instanceof HttpError)) {
    if (error instanceof Error && error.message) {
      return error.message
    }
    return fallback
  }

  if (error.code === "CONFIG_ERROR") {
    return "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL)."
  }

  if (error.code === "INSTITUTE_CONTEXT_TRANSITIONING") {
    return "Institute context is switching. Please try again in a moment."
  }

  if (error.code === "INSTITUTE_CONTEXT_MISSING") {
    return "Select an active institute first."
  }

  if (error.code === "INSTITUTE_CONTEXT_MISMATCH") {
    return "The selected institute does not match this request."
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.code === "INVITATION_RESEND_COOLDOWN") {
    return "Please wait before resending this invitation."
  }

  if (error.status === 429) {
    return "Too many requests. Please wait a moment and try again."
  }

  switch (error.code) {
    case "VALIDATION_ERROR":
      return error.message || "Please check the entered details and try again."
    case "INVALID_ROLE":
      return "One or more selected roles are invalid or inactive for this institute."
    case "INACTIVE_ROLE":
      return "Inactive roles cannot be assigned to members."
    case "INVALID_BRANCH":
    case "ARCHIVED_BRANCH":
      return "One or more selected branches are invalid or archived."
    case "INVITATION_EMAIL_REQUIRED":
      return "An email address is required to send an invitation."
    case "PERMISSION_DENIED":
      return "You don't have permission to perform this action."
    case "BRANCH_ACCESS_DENIED":
      return "This action or assignment exceeds your authorized branch access."
    case "PRIVILEGE_ESCALATION":
      return "You cannot assign roles or permissions that exceed your own authority."
    case "OWNER_PROTECTED":
      return "The primary institute owner is protected and cannot be modified or removed here."
    case "OWNER_BRANCH_ACCESS_PROTECTED":
      return "The primary institute owner must retain access to all branches."
    case "SUBSCRIPTION_REQUIRED":
      return "An active subscription or trial is required for member and invitation changes."
    case "SUBSCRIPTION_READ_ONLY":
      return getSharedSubscriptionErrorMessage(error) ?? fallback
    case "INSTITUTE_NOT_ACTIVE":
      return "The institute must be active to manage members or invitations."
    case "MEMBER_NOT_FOUND":
      return "This member was not found or is outside your branch scope."
    case "INVITATION_NOT_FOUND":
      return "This invitation was not found or is no longer accessible."
    case "ROLE_NOT_FOUND":
      return "The selected role was not found."
    case "ROLE_ASSIGNMENT_NOT_FOUND":
      return "That role is not currently assigned to this member."
    case "MEMBER_ALREADY_LINKED":
      return "This member already has a linked CRM account."
    case "AUTH_ALREADY_MEMBER":
      return "This authentication account is already a member of the institute."
    case "INVITATION_ALREADY_PENDING":
      return "A pending invitation already exists for this member or email. Resend or revoke the existing invitation instead."
    case "INVITATION_NO_LONGER_ELIGIBLE":
      return "This member is no longer eligible for this invitation."
    case "INVITATION_ALREADY_ACCEPTED":
      return "This invitation has already been accepted."
    case "INVITATION_REVOKED":
      return "This invitation has already been revoked."
    case "MEMBER_ARCHIVED":
      return "Archived members cannot be edited or reactivated."
    case "MEMBER_ALREADY_ARCHIVED":
      return "This member is already archived."
    case "MEMBER_ALREADY_INACTIVE":
      return "This member is already inactive."
    case "MEMBER_ALREADY_ACTIVE":
      return "This member is already active."
    case "MEMBER_NOT_ACTIVE":
    case "INACTIVE_MEMBER":
      return "Only active members can perform this operation or receive role assignments."
    case "INSTITUTE_ACCESS_DENIED":
      return "You do not have active access to this institute."
    case "CROSS_TENANT_ACCESS_DENIED":
      return "Your session token is scoped to a different institute."
    case "CONFLICT":
      return error.message || "This request conflicts with existing data."
    default:
      return error.message || fallback
  }
}
