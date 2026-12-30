import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const ROLE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the role details and try again.",
  INSTITUTE_CONTEXT_REQUIRED: "Select an active institute before managing roles.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  INVALID_PERMISSION:
    "One or more selected permissions are invalid or unavailable.",
  INVALID_ROLE: "The selected role is invalid or belongs to another institute.",
  INACTIVE_ROLE: "This role is inactive and cannot be used for assignment.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session does not match the selected institute.",
  PERMISSION_DENIED:
    "You do not have permission to perform this role management action.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to create or update roles.",
  SYSTEM_ROLE_PROTECTED:
    "Predefined system roles cannot be deactivated or archived, and Administrator permissions cannot be removed.",
  PRIVILEGE_ESCALATION:
    "You cannot grant or customize permissions beyond your own effective authority.",
  ROLE_NOT_FOUND: "This role could not be found. It may have been removed.",
  ROLE_ALREADY_EXISTS: "A role with this name already exists in this institute.",
  INSTITUTE_NOT_ACTIVE:
    "Complete institute setup and ensure the institute is active before modifying roles.",
  ROLE_IN_USE:
    "This role is currently assigned to active members and cannot be archived.",
  ROLE_ALREADY_ARCHIVED: "This role is already archived.",
  ROLE_ARCHIVED: "Archived roles cannot be modified.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

export function getRoleErrorCode(error: unknown): string | null {
  if (error instanceof HttpError && typeof error.code === "string") {
    return error.code
  }
  return null
}

export function getRoleErrorMessage(
  error: unknown,
  fallback = "Something went wrong while processing the role request."
): string {
  if (!(error instanceof HttpError)) {
    return fallback
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && ROLE_ERROR_MESSAGES[error.code]) {
    return ROLE_ERROR_MESSAGES[error.code]
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return ROLE_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  return error.message || fallback
}

export function isRolePermissionError(error: unknown): boolean {
  if (!(error instanceof HttpError)) {
    return false
  }
  return (
    error.code === "PERMISSION_DENIED" ||
    error.code === "SYSTEM_ROLE_PROTECTED" ||
    error.code === "PRIVILEGE_ESCALATION" ||
    error.status === 403
  )
}
