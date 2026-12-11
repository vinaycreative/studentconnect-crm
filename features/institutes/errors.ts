import { HttpError } from "@/lib/http"

export function getInstituteDiscoveryErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't load your institutes. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server to load your institutes. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many requests while loading institutes. Please wait a moment and try again."
  }

  return error.message || "Couldn't load your institutes. Please try again."
}

export function getInstituteSwitchErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't switch institutes. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server to switch institutes. Your current workspace was kept unchanged."
  }

  if (error.code === "INSTITUTE_ACCESS_DENIED" || error.status === 403) {
    return "You do not have active membership access to that institute."
  }

  if (error.status === 429) {
    return "Too many switch attempts. Please wait a moment and try again."
  }

  return error.message || "Couldn't switch institutes. Please try again."
}

export const INSTITUTE_CREATION_RESTRICTED_CODES = new Set([
  "ONBOARDING_REQUIRED",
  "SETUP_REQUIRED",
  "SUBSCRIPTION_ENTITLEMENT_REQUIRED",
  "ENTITLEMENT_LIMIT_EXCEEDED",
  "ACCOUNT_NOT_ACTIVE",
])

export function isInstituteCreationRestrictedError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    Boolean(error.code) &&
    INSTITUTE_CREATION_RESTRICTED_CODES.has(error.code as string)
  )
}

export function isInstituteQuotaExhaustedError(error: unknown): boolean {
  return (
    error instanceof HttpError &&
    (error.code === "ENTITLEMENT_LIMIT_EXCEEDED" ||
      error.code === "SUBSCRIPTION_ENTITLEMENT_REQUIRED")
  )
}

export function isInstituteSlugTakenError(error: unknown): boolean {
  return error instanceof HttpError && error.code === "INSTITUTE_SLUG_TAKEN"
}

export function getOnboardingStatusErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't check institute creation eligibility. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server to check eligibility. Check your connection and try again."
  }

  if (error.status === 401) {
    return "Your session has expired. Please sign in again."
  }

  if (error.status === 429) {
    return "Too many requests while checking eligibility. Please wait a moment and try again."
  }

  return (
    error.message ||
    "Couldn't check institute creation eligibility. Please try again."
  )
}

export function getCreateInstituteErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't create the institute. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server. We refreshed your institute list to check whether the institute was created before retrying."
  }

  if (error.status === 401) {
    return "Your session has expired. Please sign in again."
  }

  switch (error.code) {
    case "VALIDATION_ERROR":
      return (
        error.message ||
        "Some institute details are invalid. Check the highlighted fields and try again."
      )
    case "ONBOARDING_REQUIRED":
      return "Complete your initial institute onboarding before creating an additional institute."
    case "SETUP_REQUIRED":
      return "Complete setup for your pending institute before creating an additional institute."
    case "SUBSCRIPTION_ENTITLEMENT_REQUIRED":
      return "Your active owner subscription does not allow creating another institute right now, or your institute limit has been reached."
    case "ENTITLEMENT_LIMIT_EXCEEDED":
      return "You have reached the maximum number of institutes permitted by your subscription."
    case "ACCOUNT_NOT_ACTIVE":
      return "Your account is not active and cannot create an additional institute."
    case "INSTITUTE_SLUG_TAKEN":
      return "That institute slug is already taken. Choose another slug or leave it blank."
    case "INSTITUTE_CONFLICT":
      return "An institute with a conflicting code or identifier already exists. Please try again."
    case "INTERNAL_ERROR":
      return "The server encountered an unexpected error while creating the institute. Please try again."
    default:
      break
  }

  if (error.status === 429) {
    return "Too many institute creation requests. Please wait a moment and try again."
  }

  return error.message || "Couldn't create the institute. Please try again."
}
