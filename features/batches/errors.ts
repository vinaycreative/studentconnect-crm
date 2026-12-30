import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const BATCH_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
  "ENTITLEMENT_DISABLED",
])

const BATCH_BRANCH_ERROR_CODES = new Set([
  "BRANCH_NOT_ACTIVE",
  "BRANCH_INACTIVE",
  "BRANCH_ARCHIVED",
  "BRANCH_ACCESS_DENIED",
  "BRANCH_NOT_FOUND",
  "BRANCH_CONTEXT_REQUIRED",
  "CONFLICTING_BRANCH_CONTEXT",
])

const BATCH_COURSE_ERROR_CODES = new Set([
  "COURSE_NOT_FOUND",
  "COURSE_NOT_ACTIVE",
  "COURSE_NOT_AVAILABLE_AT_BRANCH",
])

const BATCH_SESSION_ERROR_CODES = new Set([
  "SESSION_NOT_FOUND",
  "SESSION_NOT_ASSIGNABLE",
])

const BATCH_CAPACITY_ERROR_CODES = new Set([
  "BATCH_CAPACITY_BELOW_OCCUPANCY",
  "BATCH_CAPACITY_EXCEEDED",
])

const BATCH_LIFECYCLE_CONFLICT_ERROR_CODES = new Set([
  "BATCH_ARCHIVED",
  "BATCH_ALREADY_ARCHIVED",
  "BATCH_COMPLETED",
  "BATCH_ALREADY_COMPLETED",
  "BATCH_CANCELLED",
  "BATCH_ALREADY_CANCELLED",
  "BATCH_ALREADY_ACTIVE",
  "BATCH_NOT_ACTIVE",
  "BATCH_NOT_ASSIGNABLE",
])

const BATCH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the batch details and try again.",
  INSTITUTE_CONTEXT_REQUIRED:
    "Select an active institute before managing batches.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  CONFLICTING_BRANCH_CONTEXT:
    "Conflicting branch context detected. Refresh and try again.",
  BRANCH_CONTEXT_REQUIRED: "Select an accessible active branch first.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session token is scoped to a different institute.",
  PERMISSION_DENIED: "You do not have permission to perform this batch action.",
  BRANCH_ACCESS_DENIED:
    "You do not have branch access for this batch or selected branch.",
  BRANCH_INACTIVE:
    "This branch is inactive. Select an active branch to create or modify batches.",
  BRANCH_NOT_ACTIVE:
    "The target branch must be active before creating or modifying batches.",
  BRANCH_ARCHIVED: "Cannot modify batches belonging to an archived branch.",
  BRANCH_NOT_FOUND: "The selected branch could not be found in this institute.",
  COURSE_NOT_FOUND: "The selected course could not be found in this institute.",
  COURSE_NOT_ACTIVE:
    "Batch creation requires an active course. Select an active course.",
  COURSE_NOT_AVAILABLE_AT_BRANCH:
    "The selected course is not available at the chosen branch.",
  SESSION_NOT_FOUND:
    "The selected academic session could not be found in this institute.",
  SESSION_NOT_ASSIGNABLE:
    "Completed or archived academic sessions cannot be assigned to batches.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to create or update batches.",
  ENTITLEMENT_DISABLED:
    "Academic management (academic.enabled) is not enabled on your current subscription plan.",
  BATCH_NOT_FOUND:
    "This batch could not be found or is outside your visible branch scope.",
  INSTITUTE_NOT_ACTIVE:
    "The institute must be active before managing batches.",
  BATCH_CONFLICT:
    "A batch conflict occurred while generating the batch code. Please retry.",
  BATCH_ARCHIVED: "Archived batches cannot be modified.",
  BATCH_ALREADY_ARCHIVED: "This batch is already archived.",
  BATCH_COMPLETED: "Completed batches cannot be modified and can only be archived.",
  BATCH_ALREADY_COMPLETED: "This batch is already completed.",
  BATCH_CANCELLED: "Cancelled batches cannot be modified and can only be archived.",
  BATCH_ALREADY_CANCELLED: "This batch is already cancelled.",
  BATCH_ALREADY_ACTIVE: "This batch is already active.",
  BATCH_NOT_ACTIVE: "Only active batches can be completed.",
  BATCH_CAPACITY_BELOW_OCCUPANCY:
    "Batch capacity cannot be reduced below current enrollment.",
  BATCH_NOT_ASSIGNABLE:
    "This batch is not eligible for new academic assignments.",
  BATCH_CAPACITY_EXCEEDED: "Batch capacity limit has been exceeded.",
  CONFLICT: "This batch conflicts with an existing academic record.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

const SERVER_DETAIL_MESSAGE_CODES = new Set([
  "VALIDATION_ERROR",
  "BATCH_CONFLICT",
  "BATCH_CAPACITY_BELOW_OCCUPANCY",
  "BATCH_CAPACITY_EXCEEDED",
  "BATCH_NOT_ASSIGNABLE",
  "COURSE_NOT_AVAILABLE_AT_BRANCH",
  "COURSE_NOT_ACTIVE",
  "SESSION_NOT_ASSIGNABLE",
  "BATCH_ARCHIVED",
  "BATCH_ALREADY_ARCHIVED",
  "BATCH_COMPLETED",
  "BATCH_ALREADY_COMPLETED",
  "BATCH_CANCELLED",
  "BATCH_ALREADY_CANCELLED",
  "BATCH_ALREADY_ACTIVE",
  "BATCH_NOT_ACTIVE",
])

export function getBatchErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isBatchPermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      BATCH_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function isBatchBranchError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code !== undefined &&
    BATCH_BRANCH_ERROR_CODES.has(error.code)
  )
}

export function isBatchCourseError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code !== undefined &&
    BATCH_COURSE_ERROR_CODES.has(error.code)
  )
}

export function isBatchSessionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code !== undefined &&
    BATCH_SESSION_ERROR_CODES.has(error.code)
  )
}

export function isBatchCapacityError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code !== undefined &&
    BATCH_CAPACITY_ERROR_CODES.has(error.code)
  )
}

export function isBatchConflictError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "BATCH_CONFLICT"
}

export function isBatchLifecycleConflictError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code !== undefined &&
    BATCH_LIFECYCLE_CONFLICT_ERROR_CODES.has(error.code)
  )
}

export function getBatchErrorMessage(
  error: unknown,
  fallback = "Unable to complete batch action."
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
    return BATCH_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  if (error.code && SERVER_DETAIL_MESSAGE_CODES.has(error.code)) {
    return error.message || BATCH_ERROR_MESSAGES[error.code]
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && BATCH_ERROR_MESSAGES[error.code]) {
    return BATCH_ERROR_MESSAGES[error.code]
  }

  return error.message || fallback
}
