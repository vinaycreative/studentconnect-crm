import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const CLASSROOM_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
  "ENTITLEMENT_DISABLED",
])

const CLASSROOM_BRANCH_ERROR_CODES = new Set([
  "BRANCH_NOT_ACTIVE",
  "BRANCH_INACTIVE",
  "BRANCH_ARCHIVED",
  "BRANCH_ACCESS_DENIED",
  "BRANCH_NOT_FOUND",
  "BRANCH_CONTEXT_REQUIRED",
  "CONFLICTING_BRANCH_CONTEXT",
])

const CLASSROOM_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the classroom details and try again.",
  INVALID_CLASSROOM_AMENITIES:
    "Please review the classroom amenities, seating type, and equipment list.",
  INSTITUTE_CONTEXT_REQUIRED:
    "Select an active institute before managing classrooms.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  CONFLICTING_BRANCH_CONTEXT:
    "Conflicting branch context detected. Refresh and try again.",
  BRANCH_CONTEXT_REQUIRED: "Select an accessible active branch first.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session token is scoped to a different institute.",
  PERMISSION_DENIED:
    "You do not have permission to perform this classroom action.",
  BRANCH_ACCESS_DENIED:
    "You do not have branch access for this classroom or selected branch.",
  BRANCH_INACTIVE:
    "This branch is inactive. Select an active branch to create or update classrooms.",
  BRANCH_NOT_ACTIVE:
    "The target branch must be active before creating or modifying classrooms.",
  BRANCH_ARCHIVED:
    "Cannot modify classrooms belonging to an archived branch.",
  BRANCH_NOT_FOUND: "The selected branch could not be found in this institute.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to create or update classrooms.",
  ENTITLEMENT_DISABLED:
    "Academic management (academic.enabled) is not enabled on your current subscription plan.",
  CLASSROOM_NOT_FOUND:
    "This classroom could not be found or is outside your visible branch scope.",
  INSTITUTE_NOT_ACTIVE:
    "The institute must be active before managing classrooms.",
  CLASSROOM_CONFLICT:
    "A classroom with this code or identifier already exists in the selected branch.",
  CLASSROOM_ARCHIVED: "Archived classrooms cannot be modified.",
  CLASSROOM_ALREADY_ARCHIVED: "This classroom is already archived.",
  CLASSROOM_ALREADY_INACTIVE: "This classroom is already inactive.",
  CLASSROOM_ALREADY_ACTIVE: "This classroom is already active.",
  CLASSROOM_NOT_ACTIVE:
    "Inactive or archived classrooms are not eligible for scheduling.",
  CONFLICT: "This classroom conflicts with an existing academic record.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

export function getClassroomErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isClassroomConflictError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "CLASSROOM_CONFLICT"
}

export function isInvalidClassroomAmenitiesError(error: unknown): boolean {
  return (
    error instanceof HttpError && error.code === "INVALID_CLASSROOM_AMENITIES"
  )
}

export function isClassroomBranchError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code !== undefined &&
    CLASSROOM_BRANCH_ERROR_CODES.has(error.code)
  )
}

export function isClassroomPermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      CLASSROOM_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getClassroomErrorMessage(
  error: unknown,
  fallback = "Unable to complete classroom action."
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
    return CLASSROOM_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  if (
    error.code === "VALIDATION_ERROR" ||
    error.code === "INVALID_CLASSROOM_AMENITIES" ||
    error.code === "CLASSROOM_CONFLICT"
  ) {
    return error.message || CLASSROOM_ERROR_MESSAGES[error.code]
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && CLASSROOM_ERROR_MESSAGES[error.code]) {
    return CLASSROOM_ERROR_MESSAGES[error.code]
  }

  return error.message || fallback
}
