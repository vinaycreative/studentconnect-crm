import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const COURSE_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "BRANCH_INACTIVE",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
  "ENTITLEMENT_DISABLED",
])

const COURSE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the course details and try again.",
  INSTITUTE_CONTEXT_REQUIRED:
    "Select an active institute before managing courses.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  BRANCH_CONTEXT_REQUIRED:
    "Select an active branch before updating branch pricing.",
  CONFLICTING_BRANCH_CONTEXT:
    "Branch context mismatch detected. Refresh and try again.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session token is scoped to a different institute.",
  PERMISSION_DENIED:
    "You do not have permission to perform this course action.",
  BRANCH_ACCESS_DENIED:
    "You do not have authorization for this branch or all-branch course scope.",
  BRANCH_INACTIVE:
    "Branch pricing can only be updated for an active branch.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to create or update courses.",
  ENTITLEMENT_DISABLED:
    "Academic management (academic.enabled) is not enabled on your current subscription plan.",
  COURSE_NOT_FOUND:
    "This course could not be found in the selected institute.",
  BRANCH_NOT_FOUND:
    "The selected branch could not be found in this institute.",
  SUBJECT_NOT_FOUND:
    "The selected subject could not be found in this institute.",
  COURSE_SUBJECT_NOT_FOUND:
    "This subject is not currently assigned to the course.",
  INSTITUTE_NOT_ACTIVE:
    "The institute must be active before managing courses.",
  COURSE_CONFLICT:
    "A course with this name or code conflicts with an existing course in this institute.",
  COURSE_BRANCHES_REQUIRED:
    "Select at least one active branch when course availability is set to selected branches.",
  COURSE_ARCHIVED: "Archived courses cannot be modified.",
  COURSE_ALREADY_ARCHIVED: "This course is already archived.",
  COURSE_ALREADY_ACTIVE: "This course is already active.",
  COURSE_ALREADY_INACTIVE: "This course is already inactive.",
  COURSE_NOT_AVAILABLE_AT_BRANCH:
    "This course is not available at the selected branch.",
  BRANCH_ARCHIVED:
    "Archived branches cannot be used for course availability or pricing.",
  BRANCH_NOT_ACTIVE:
    "Only active branches can be used for course availability or pricing.",
  SUBJECT_NOT_ACTIVE:
    "Only active subjects can be assigned to a course.",
  COURSE_SUBJECT_ALREADY_ASSIGNED:
    "This subject is already assigned to the course.",
  CONFLICT: "This course conflicts with an existing academic record.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

export function getCourseErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isCourseConflictError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "COURSE_CONFLICT"
}

export function isCourseBranchesRequiredError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "COURSE_BRANCHES_REQUIRED"
}

export function isCourseNotAvailableAtBranchError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code === "COURSE_NOT_AVAILABLE_AT_BRANCH"
  )
}

export function isCourseEntitlementDisabledError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "ENTITLEMENT_DISABLED"
}

export function isCoursePermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      COURSE_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getCourseErrorMessage(
  error: unknown,
  fallback = "Unable to complete course action."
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
    return COURSE_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  if (
    error.code === "VALIDATION_ERROR" ||
    error.code === "COURSE_CONFLICT" ||
    error.code === "COURSE_BRANCHES_REQUIRED" ||
    error.code === "COURSE_NOT_AVAILABLE_AT_BRANCH"
  ) {
    return error.message || COURSE_ERROR_MESSAGES[error.code]
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && COURSE_ERROR_MESSAGES[error.code]) {
    return COURSE_ERROR_MESSAGES[error.code]
  }

  return error.message || fallback
}
