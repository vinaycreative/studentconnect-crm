import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const PROFESSOR_PERMISSION_ERROR_CODES = new Set([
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

export function getProfessorErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isProfessorPermissionError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    ((error.code !== undefined &&
      PROFESSOR_PERMISSION_ERROR_CODES.has(error.code)) ||
      error.status === 403)
  )
}

export function getProfessorErrorMessage(
  error: unknown,
  fallback = "Unable to complete professor action.",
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
      return "You don't have permission to perform this professor action."
    case "BRANCH_ACCESS_DENIED":
      return "This professor or branch filter is outside your authorized branch scope."
    case "OWNER_PROTECTED":
      return "Only the primary institute owner can manage the owner's professor profile."
    case "PRIVILEGE_ESCALATION":
      return "You cannot assign roles or permissions that exceed your own authority."
    case "SUBSCRIPTION_REQUIRED":
      return "An active subscription or trial is required for professor changes."
    case "SUBSCRIPTION_READ_ONLY":
      return getSharedSubscriptionErrorMessage(error) ?? fallback
    case "ENTITLEMENT_DISABLED":
      return "This staff operation is disabled on your current subscription plan."
    case "ENTITLEMENT_LIMIT_EXCEEDED":
      return "Staff entitlement limit reached for your current subscription plan. Upgrade or free up a slot."
    case "PROFESSOR_NOT_FOUND":
      return "This professor profile was not found or is outside your branch scope."
    case "MEMBER_NOT_FOUND":
      return "The linked member was not found or is outside your branch scope."
    case "INSTITUTE_NOT_FOUND":
      return "The selected institute could not be found."
    case "INSTITUTE_NOT_ACTIVE":
      return "The institute must be active to manage professors."
    case "PROFESSOR_PROFILE_EXISTS":
      return "This institute member already has a professor profile."
    case "PROFESSOR_CONFLICT":
      return "A professor code allocation conflict occurred. Please try again."
    case "PROFESSOR_ARCHIVED":
      return "Archived professor profiles cannot be modified or reactivated."
    case "PROFESSOR_ALREADY_ARCHIVED":
      return "This professor profile is already archived."
    case "PROFESSOR_ALREADY_INACTIVE":
      return "This professor profile is already inactive."
    case "PROFESSOR_ALREADY_ACTIVE":
      return "This professor profile is already active."
    case "MEMBER_ARCHIVED":
      return "Archived members cannot receive or reactivate a professor profile."
    case "MEMBER_NOT_ACTIVE":
      return "The linked member must be active before reactivating this professor profile."
    case "PROFESSOR_SUBJECT_ALREADY_ASSIGNED":
      return "This subject expertise is already assigned to the professor."
    case "PROFESSOR_SUBJECT_NOT_FOUND":
      return "This subject expertise association was not found."
    case "SUBJECT_NOT_FOUND":
      return "The selected subject was not found in this institute."
    case "SUBJECT_NOT_ACTIVE":
      return "Only active subjects can be assigned as professor expertise."
    case "SUBJECT_ARCHIVED":
      return "Archived subjects cannot be assigned or modified."
    case "PROFESSOR_NOT_ACTIVE":
      return "Only active professors can be modified for subject expertise."
    case "CONFLICT":
      return error.message || "This request conflicts with existing data."
    default:
      return error.message || fallback
  }
}

export function getProfessorExpertiseErrorMessage(
  error: unknown,
  fallback = "Unable to complete subject expertise action.",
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
      return (
        error.message ||
        "Please check the selected subject or filter values and try again."
      )
    case "INSTITUTE_CONTEXT_REQUIRED":
      return "An active institute context is required."
    case "CONFLICTING_INSTITUTE_CONTEXT":
      return "The active institute context does not match this request."
    case "UNAUTHENTICATED":
      return "Your session has expired. Sign in again to continue."
    case "INSTITUTE_ACCESS_DENIED":
      return "You do not have active access to this institute."
    case "CROSS_TENANT_ACCESS_DENIED":
      return "Your session token is scoped to a different institute."
    case "PERMISSION_DENIED":
      return "You don't have permission to access or manage professor subject expertise."
    case "BRANCH_ACCESS_DENIED":
      return "This professor is outside your authorized branch scope."
    case "SUBSCRIPTION_REQUIRED":
      return "An active subscription or trial is required for subject expertise changes."
    case "SUBSCRIPTION_READ_ONLY":
      return getSharedSubscriptionErrorMessage(error) ?? fallback
    case "ENTITLEMENT_DISABLED":
      return "Academic management (academic.enabled) is not enabled on your current subscription plan."
    case "PROFESSOR_NOT_FOUND":
      return "This professor profile was not found or is outside your accessible scope."
    case "SUBJECT_NOT_FOUND":
      return "The selected subject was not found in this institute."
    case "PROFESSOR_SUBJECT_NOT_FOUND":
      return "This subject expertise association was not found."
    case "INSTITUTE_NOT_ACTIVE":
      return "The institute must be active to manage professor subject expertise."
    case "PROFESSOR_SUBJECT_ALREADY_ASSIGNED":
      return "This subject expertise is already assigned to the professor."
    case "PROFESSOR_NOT_ACTIVE":
      return "Only active professors can be modified for subject expertise."
    case "PROFESSOR_ARCHIVED":
      return "Archived professor profiles cannot be modified."
    case "SUBJECT_NOT_ACTIVE":
      return "Only active subjects can be assigned as professor expertise."
    case "SUBJECT_ARCHIVED":
      return "Archived subjects cannot be assigned or modified."
    case "CONFLICT":
      return (
        error.message ||
        "This subject expertise request conflicts with existing data."
      )
    default:
      return error.message || fallback
  }
}
