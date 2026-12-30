import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const EMPLOYEE_PERMISSION_ERROR_CODES = new Set([
  "PERMISSION_DENIED",
  "INSTITUTE_ACCESS_DENIED",
  "CROSS_TENANT_ACCESS_DENIED",
  "BRANCH_ACCESS_DENIED",
  "OWNER_PROTECTED",
  "PRIVILEGE_ESCALATION",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_READ_ONLY",
  "ENTITLEMENT_DISABLED",
  "ENTITLEMENT_LIMIT_EXCEEDED",
])

export function getEmployeeErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isEmployeePermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      EMPLOYEE_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getEmployeeErrorMessage(
  error: unknown,
  fallback = "Unable to complete employee action.",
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

  switch (error.code) {
    case "VALIDATION_ERROR":
      return error.message || "Please check the entered details and try again."
    case "INSTITUTE_CONTEXT_REQUIRED":
      return "An active institute context is required."
    case "CONFLICTING_INSTITUTE_CONTEXT":
      return "The active institute context does not match this request."
    case "INVALID_BRANCH":
      return "One or more selected branches are invalid or archived."
    case "INVALID_ROLE":
      return "One or more selected roles are invalid or inactive for this institute."
    case "UNAUTHENTICATED":
      return "Your session has expired. Sign in again to continue."
    case "INSTITUTE_ACCESS_DENIED":
      return "You do not have active access to this institute."
    case "CROSS_TENANT_ACCESS_DENIED":
      return "Your session token is scoped to a different institute."
    case "PERMISSION_DENIED":
      return "You don't have permission to perform this employee action."
    case "BRANCH_ACCESS_DENIED":
      return "This employee or branch filter is outside your authorized branch scope."
    case "OWNER_PROTECTED":
      return "Only the primary institute owner can manage the owner's employee profile."
    case "PRIVILEGE_ESCALATION":
      return "You cannot assign roles or permissions that exceed your own authority."
    case "SUBSCRIPTION_REQUIRED":
      return "An active subscription or trial is required for employee changes."
    case "SUBSCRIPTION_READ_ONLY":
      return getSharedSubscriptionErrorMessage(error) ?? fallback
    case "ENTITLEMENT_DISABLED":
      return "Employee management is disabled on your current subscription plan."
    case "ENTITLEMENT_LIMIT_EXCEEDED":
      return "Employee limit reached for your current subscription plan. Upgrade or free up an employee slot."
    case "EMPLOYEE_NOT_FOUND":
      return "This employee profile was not found or is outside your branch scope."
    case "MEMBER_NOT_FOUND":
      return "The linked member was not found or is outside your branch scope."
    case "INSTITUTE_NOT_FOUND":
      return "The selected institute could not be found."
    case "INSTITUTE_NOT_ACTIVE":
      return "The institute must be active to manage employees."
    case "EMPLOYEE_PROFILE_EXISTS":
      return "This institute member already has an employee profile."
    case "EMPLOYEE_CONFLICT":
      return "An employee code allocation conflict occurred. Please try again."
    case "EMPLOYEE_ARCHIVED":
      return "Archived employee profiles cannot be modified or transitioned."
    case "EMPLOYEE_ALREADY_ARCHIVED":
      return "This employee profile is already archived."
    case "EMPLOYEE_ALREADY_INACTIVE":
      return "This employee profile is already inactive."
    case "EMPLOYEE_ALREADY_ACTIVE":
      return "This employee profile is already active."
    case "EMPLOYEE_ALREADY_TERMINATED":
      return "This employee profile is already terminated."
    case "EMPLOYEE_TERMINATED":
      return "Terminated employee profiles cannot be modified, deactivated, or reactivated."
    case "MEMBER_ARCHIVED":
      return "Archived members cannot receive or reactivate an employee profile."
    case "MEMBER_NOT_ACTIVE":
      return "The linked member must be active before reactivating this employee profile."
    case "CONFLICT":
      return error.message || "This request conflicts with existing data."
    default:
      return error.message || fallback
  }
}
