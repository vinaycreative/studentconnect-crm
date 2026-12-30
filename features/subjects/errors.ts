import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const SUBJECT_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
  "ENTITLEMENT_DISABLED",
])

const SUBJECT_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the subject details and try again.",
  INSTITUTE_CONTEXT_REQUIRED:
    "Select an active institute before managing subjects.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session token is scoped to a different institute.",
  PERMISSION_DENIED:
    "You do not have permission to perform this subject action.",
  BRANCH_ACCESS_DENIED:
    "All-branch authorization is required to manage institute-wide subjects.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to create or update subjects.",
  ENTITLEMENT_DISABLED:
    "Academic management (academic.enabled) is not enabled on your current subscription plan.",
  SUBJECT_NOT_FOUND:
    "This subject could not be found in the selected institute.",
  INSTITUTE_NOT_ACTIVE:
    "The institute must be active before managing subjects.",
  SUBJECT_CONFLICT:
    "A subject with this name already exists or conflicts with an existing subject in this institute.",
  SUBJECT_ARCHIVED: "Archived subjects cannot be modified.",
  SUBJECT_ALREADY_ARCHIVED: "This subject is already archived.",
  SUBJECT_ALREADY_INACTIVE: "This subject is already inactive.",
  SUBJECT_ALREADY_ACTIVE: "This subject is already active.",
  SUBJECT_NOT_ACTIVE:
    "Only active subjects can be assigned to academic associations.",
  CONFLICT: "This subject conflicts with an existing academic record.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

export function getSubjectErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isSubjectConflictError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "SUBJECT_CONFLICT"
}

export function isSubjectPermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      SUBJECT_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getSubjectErrorMessage(
  error: unknown,
  fallback = "Unable to complete subject action."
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
    return SUBJECT_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  if (error.code === "VALIDATION_ERROR" || error.code === "SUBJECT_CONFLICT") {
    return error.message || SUBJECT_ERROR_MESSAGES[error.code]
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && SUBJECT_ERROR_MESSAGES[error.code]) {
    return SUBJECT_ERROR_MESSAGES[error.code]
  }

  return error.message || fallback
}
