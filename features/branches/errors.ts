import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const BRANCH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Please review the branch details and try again.",
  INSTITUTE_CONTEXT_REQUIRED: "Select an active institute before managing branches.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session does not match the selected institute.",
  INSTITUTE_ACCESS_DENIED: "You do not have active access to this institute.",
  PERMISSION_DENIED: "You do not have permission to perform this branch action.",
  BRANCH_ACCESS_DENIED:
    "You do not have access to this branch under your assigned branch scope.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to modify branches.",
  ENTITLEMENT_DISABLED:
    "Branch management is not enabled for your current subscription plan.",
  ENTITLEMENT_LIMIT_EXCEEDED:
    "Branch limit reached for your current plan. Upgrade or archive an unused branch.",
  BRANCH_NOT_FOUND: "This branch could not be found. It may have been removed or hidden.",
  INSTITUTE_NOT_ACTIVE:
    "Complete institute setup and ensure the institute is active before modifying branches.",
  DEFAULT_BRANCH_REPLACEMENT_REQUIRED:
    "Select an active replacement branch before deactivating or archiving the default branch.",
  INVALID_REPLACEMENT_BRANCH:
    "The selected replacement branch is not eligible. Choose another active branch in this institute.",
  BRANCH_ARCHIVED: "Archived branches cannot be edited or reactivated.",
  BRANCH_ALREADY_ARCHIVED: "This branch is already archived.",
  BRANCH_ALREADY_INACTIVE: "This branch is already inactive.",
  BRANCH_ALREADY_ACTIVE: "This branch is already active.",
  INACTIVE_DEFAULT_BRANCH:
    "Only an active branch can be set as the institute default.",
  BRANCH_CONFLICT:
    "A branch code conflict occurred while saving. Please try again.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
}

export function getBranchErrorCode(error: unknown): string | null {
  if (error instanceof HttpError && typeof error.code === "string") {
    return error.code
  }
  return null
}

export function getBranchErrorMessage(
  error: unknown,
  fallback = "Something went wrong while processing the branch request."
): string {
  if (!(error instanceof HttpError)) {
    return fallback
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && BRANCH_ERROR_MESSAGES[error.code]) {
    return BRANCH_ERROR_MESSAGES[error.code]
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return BRANCH_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  return error.message || fallback
}

export function isBranchPermissionError(error: unknown): boolean {
  if (!(error instanceof HttpError)) {
    return false
  }
  return (
    error.code === "PERMISSION_DENIED" ||
    error.code === "BRANCH_ACCESS_DENIED" ||
    error.status === 403
  )
}

export function isReplacementRequiredError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    error.code === "DEFAULT_BRANCH_REPLACEMENT_REQUIRED"
  )
}
