import { HttpError } from "@/lib/http"

const SUBSCRIPTION_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  VALIDATION_ERROR: "Invalid subscription or plan request parameters.",
  CONFLICTING_INSTITUTE_CONTEXT:
    "Institute context mismatch detected. Refresh and try again.",
  INSTITUTE_CONTEXT_REQUIRED: "Select an active institute before checking entitlements.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  OWNER_REQUIRED:
    "Owner-level subscription details, billing history, and account usage are restricted to the institute's primary owner.",
  INSTITUTE_ACCESS_DENIED: "You do not have active membership access to this institute.",
  CROSS_TENANT_ACCESS_DENIED:
    "Your current session token is scoped to a different institute.",
  PERMISSION_DENIED:
    "Your role does not have permission to view detailed institute resource usage.",
  PLAN_NOT_FOUND: "The requested plan is not available or has not been published.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required for this operation.",
  SUBSCRIPTION_READ_ONLY:
    "Your subscription has ended. Records remain viewable in read-only mode, but changes are paused.",
  ENTITLEMENT_DISABLED:
    "This feature is disabled on the institute's current subscription plan.",
  ENTITLEMENT_LIMIT_EXCEEDED:
    "This resource has reached the limit allowed by the current subscription plan.",
  SUBSCRIPTION_ENTITLEMENT_REQUIRED:
    "Your active owner subscription does not currently permit this operation.",
  COMMUNICATION_CREDITS_INSUFFICIENT:
    "The included communication allowance and available prepaid credits are not sufficient for this request.",
  COMMUNICATION_ALLOWANCE_POLICY_CHANGE_UNRESOLVED:
    "A communication allowance or subscription policy change is pending resolution. No reservation was created.",
  FILE_SIZE_INVALID:
    "The selected file exceeds the permitted per-file size limit or is invalid.",
  FILE_TYPE_NOT_ALLOWED:
    "This file type is not supported for upload.",
  TOO_MANY_REQUESTS:
    "Too many subscription or plan requests. Please wait a moment and try again.",
}

export function getSubscriptionErrorCode(error: unknown): string | null {
  if (error instanceof HttpError && typeof error.code === "string") {
    return error.code
  }
  return null
}

export function isOwnerRequiredError(error: unknown): boolean {
  return getSubscriptionErrorCode(error) === "OWNER_REQUIRED"
}

export function isSubscriptionRequiredError(error: unknown): boolean {
  return getSubscriptionErrorCode(error) === "SUBSCRIPTION_REQUIRED"
}

export function isSubscriptionReadOnlyError(error: unknown): boolean {
  return getSubscriptionErrorCode(error) === "SUBSCRIPTION_READ_ONLY"
}

export function isEntitlementDisabledError(error: unknown): boolean {
  return getSubscriptionErrorCode(error) === "ENTITLEMENT_DISABLED"
}

export function isEntitlementLimitExceededError(error: unknown): boolean {
  return getSubscriptionErrorCode(error) === "ENTITLEMENT_LIMIT_EXCEEDED"
}

export function isSubscriptionUsagePermissionError(error: unknown): boolean {
  const code = getSubscriptionErrorCode(error)
  return (
    code === "PERMISSION_DENIED" ||
    code === "OWNER_REQUIRED" ||
    code === "INSTITUTE_ACCESS_DENIED"
  )
}

export function getSubscriptionErrorMessage(
  error: unknown,
  fallback = "Unable to load subscription information."
): string {
  if (!(error instanceof HttpError)) {
    return error instanceof Error && error.message ? error.message : fallback
  }

  if (error.code && SUBSCRIPTION_ERROR_MESSAGES[error.code]) {
    return SUBSCRIPTION_ERROR_MESSAGES[error.code]
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return SUBSCRIPTION_ERROR_MESSAGES.TOO_MANY_REQUESTS
  }

  return error.message || fallback
}
