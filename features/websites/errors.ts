import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

export function getWebsiteErrorMessage(
  error: unknown,
  fallback = "The website request failed. Try again."
): string {
  if (!(error instanceof HttpError)) {
    return error instanceof Error && error.message ? error.message : fallback
  }

  switch (error.code) {
    case "WEBSITE_SLUG_TAKEN":
      return "That website address was just claimed. Check another address and try again."
    case "WEBSITE_SLUG_LOCKED":
      return "The website address is locked after its first publication."
    case "SUBSCRIPTION_READ_ONLY":
      return getSharedSubscriptionErrorMessage(error) ?? fallback
    case "ENTITLEMENT_LIMIT_EXCEEDED":
      return "Storage limit reached for your current subscription. Free up space before uploading more website media."
    case "FILE_SIZE_INVALID":
      return "The selected file exceeds the permitted per-file size limit or is invalid."
    case "FILE_TYPE_NOT_ALLOWED":
      return "This file type is not supported for website media uploads."
    case "SUBSCRIPTION_REQUIRED":
    case "ENTITLEMENT_DISABLED":
    case "WEBSITE_ENTITLEMENT_UNAVAILABLE":
      return "Website setup is unavailable for this institute's current subscription."
    case "INSTITUTE_UNAVAILABLE":
      return "Website changes are unavailable while this institute is inactive."
    case "WEBSITE_NOT_CONFIGURED":
      return "The website has not been initialized yet. Refresh the overview and try again."
    case "WEBSITE_DRAFT_REVISION_CONFLICT":
      return "The website configuration changed elsewhere. Reload the latest draft before saving your changes."
    case "WEBSITE_CONFIGURATION_INVALID":
      return "Some website settings are invalid. Review the highlighted values and try again."
    case "PERMISSION_DENIED":
      return "Your role does not have permission to make this website change."
    default:
      return error.message || fallback
  }
}

export function getWebsiteAvailabilityReason(reason: string | null): string | null {
  switch (reason) {
    case "manually_unpublished":
      return "This website was manually unpublished. Its saved configuration is still available."
    case "not_published":
      return "This website has not been published yet."
    case "institute_unavailable":
      return "Public availability is paused while the institute is inactive."
    case "subscription_unavailable":
      return "Website temporarily suspended. Your subscription is unavailable or has expired. Your website content and domain configuration are preserved."
    case "website_entitlement_disabled":
      return "The website entitlement is currently unavailable. Saved website configuration is preserved."
    case "published_snapshot_invalid":
      return "The published website snapshot is unavailable. Contact an institute administrator."
    default:
      return null
  }
}

export function getWebsiteSlugFeedback(options: {
  input: string
  debouncedSlug: string
  isChecking: boolean
  isError: boolean
  result?: { valid: boolean; available: boolean }
}): { state: "invalid" | "waiting" | "checking" | "available" | "taken" | "reserved" | "error"; message: string | null } {
  const normalized = options.input.trim().toLowerCase()
  if (!/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(normalized)) {
    return { state: "invalid", message: "Use 3–63 lowercase letters, numbers, and hyphens. Start and end with a letter or number." }
  }
  if (normalized !== options.debouncedSlug) {
    return { state: "waiting", message: "Waiting to check this address…" }
  }
  if (options.isError) {
    return { state: "error", message: "Could not check this address. Try again." }
  }
  if (options.isChecking || !options.result) {
    return { state: "checking", message: "Checking availability…" }
  }
  if (!options.result.valid) {
    return { state: "reserved", message: "This address is invalid or reserved by the platform." }
  }
  if (!options.result.available) {
    return { state: "taken", message: "This address is already in use. Try another one." }
  }
  return { state: "available", message: "This address is available." }
}
