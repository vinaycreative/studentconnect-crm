import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const SESSION_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
  "ENTITLEMENT_DISABLED",
])

const SESSION_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the academic session details and try again.",
  INSTITUTE_CONTEXT_REQUIRED:
    "Select an active institute before managing academic sessions.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session token is scoped to a different institute.",
  PERMISSION_DENIED:
    "You do not have permission to perform this academic session action.",
  BRANCH_ACCESS_DENIED:
    "All-branch authorization is required to manage institute-wide academic sessions.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to create or update academic sessions.",
  ENTITLEMENT_DISABLED:
    "Academic management (academic.enabled) is not enabled on your current subscription plan.",
  SESSION_NOT_FOUND:
    "This academic session could not be found in the selected institute.",
  INSTITUTE_NOT_ACTIVE:
    "The institute must be active before managing academic sessions.",
  SESSION_NAME_CONFLICT:
    "An academic session with this name already exists in this institute.",
  SESSION_ARCHIVED: "Archived academic sessions cannot be modified.",
  SESSION_ALREADY_ARCHIVED: "This academic session is already archived.",
  SESSION_COMPLETED:
    "Completed academic sessions cannot transition back to active or upcoming.",
  SESSION_ALREADY_COMPLETED: "This academic session is already completed.",
  SESSION_ALREADY_ACTIVE: "This academic session is already active.",
  SESSION_NOT_ASSIGNABLE:
    "Completed or archived academic sessions cannot be assigned to new batches.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

export function getAcademicSessionErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isSessionNameConflictError(error: unknown): boolean {
  return (
    error instanceof HttpError && error.code === "SESSION_NAME_CONFLICT"
  )
}

export function isAcademicSessionPermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      SESSION_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getAcademicSessionErrorMessage(
  error: unknown,
  fallback = "Unable to complete academic session action."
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

  if (error.status === 429) {
    return SESSION_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  if (error.code === "VALIDATION_ERROR") {
    return error.message || SESSION_ERROR_MESSAGES.VALIDATION_ERROR
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && SESSION_ERROR_MESSAGES[error.code]) {
    return SESSION_ERROR_MESSAGES[error.code]
  }

  return error.message || fallback
}
