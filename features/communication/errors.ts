import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

import type { CommunicationErrorKind } from "./communication.types"

const COMMUNICATION_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PERMISSION_DENIED:
    "Your role does not have permission to perform this communication action.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required for this communication feature.",
  ENTITLEMENT_DISABLED:
    "This communication capability is not enabled on the institute's current subscription plan.",
  INSTITUTE_UNAVAILABLE:
    "Communication actions are unavailable while this institute is inactive.",
  VALIDATION_ERROR: "Invalid communication request parameters.",
  NOT_FOUND: "The requested communication record was not found or is out of scope.",
  VERSION_CONFLICT:
    "This record was updated elsewhere. Refresh to load the latest version before saving.",
  IDEMPOTENCY_CONFLICT:
    "This request key was already used with different content.",
  PURCHASE_IDEMPOTENCY_CONFLICT:
    "This purchase key was already used with a different amount or tax policy.",
  PUBLISHED_ANNOUNCEMENT_IMMUTABLE:
    "Published, withdrawn, or archived announcements cannot be edited directly.",
  ANNOUNCEMENT_DELETE_FORBIDDEN: "Only draft announcements can be deleted.",
  EXTERNAL_DELIVERY_UNAVAILABLE:
    "External communication delivery is currently disabled on the server.",
  CUSTOM_CHANNEL_NOT_PERMITTED:
    "Custom message bodies are not permitted for SMS or WhatsApp channels.",
  BULK_LIMIT_EXCEEDED:
    "This request exceeds the maximum limit of 500 base recipients.",
  UNCERTAIN_DELIVERY_NOT_RETRYABLE:
    "Deliveries with an uncertain provider outcome cannot be blindly retried. Request reconciliation instead.",
  DELIVERY_NOT_RETRYABLE:
    "This delivery is not eligible for manual retry.",
  CONTACT_CHANGED:
    "Recipient contact details changed. Refresh before updating consent.",
  INVALID_EVIDENCE:
    "A verified, private communication consent document is required.",
  CONSENT_KEY_UNAVAILABLE:
    "Communication consent service is temporarily unavailable.",
  CREDENTIAL_KEY_UNAVAILABLE:
    "Provider credential encryption service is temporarily unavailable.",
  CONTEXT_PERMISSION_DENIED:
    "Your role does not have permission to communicate about this business record.",
  CONTEXT_CATEGORY_MISMATCH:
    "The selected communication category does not match this business record.",
  CONTEXT_TARGET_MISMATCH:
    "Selected recipients cannot expand beyond the contextual business record.",
  CONTEXT_RESOURCE_UNAVAILABLE:
    "This business record is unavailable or no longer eligible for communication.",
  CONTEXT_AUDIENCE_LIMIT_EXCEEDED:
    "This business record's audience exceeds the supported recipient limit.",
  CONTEXT_REFERENCE_INVALID:
    "The linked business record reference is no longer valid.",
  CONTEXT_TARGETS_UNAVAILABLE:
    "No eligible recipients remain for this business record.",
  FEE_INSTALLMENT_SETTLED:
    "This fee installment is already settled and cannot receive a payment reminder.",
  TARGETS_REQUIRED:
    "Select recipients or launch from a supported business record.",
  RECIPIENT_CATEGORIES_REQUIRED:
    "Select at least one recipient type for non-contextual communication.",
  COMMUNICATION_CREDITS_INSUFFICIENT:
    "Your included communication allowance and available prepaid credits are not sufficient for this request.",
  COMMUNICATION_ALLOWANCE_POLICY_CHANGE_UNRESOLVED:
    "A communication allowance or subscription policy change is pending resolution. No reservation was created.",
}

export function getCommunicationErrorCode(error: unknown): string | null {
  if (error instanceof HttpError && typeof error.code === "string") {
    return error.code
  }
  return null
}

/**
 * Classifies backend communication errors so UI surfaces keep permission
 * denials strictly separate from subscription/entitlement restrictions.
 */
export function classifyCommunicationError(
  error: unknown
): CommunicationErrorKind {
  const code = getCommunicationErrorCode(error)
  switch (code) {
    case "PERMISSION_DENIED":
    case "INSTITUTE_ACCESS_DENIED":
    case "OWNER_REQUIRED":
    case "CONTEXT_PERMISSION_DENIED":
      return "permission_denied"
    case "SUBSCRIPTION_REQUIRED":
    case "SUBSCRIPTION_READ_ONLY":
    case "SUBSCRIPTION_ENTITLEMENT_REQUIRED":
      return "subscription_required"
    case "ENTITLEMENT_DISABLED":
    case "ENTITLEMENT_LIMIT_EXCEEDED":
      return "entitlement_disabled"
    case "INSTITUTE_UNAVAILABLE":
      return "institute_unavailable"
    case "VERSION_CONFLICT":
    case "IDEMPOTENCY_CONFLICT":
    case "PURCHASE_IDEMPOTENCY_CONFLICT":
    case "PUBLISHED_ANNOUNCEMENT_IMMUTABLE":
    case "ANNOUNCEMENT_DELETE_FORBIDDEN":
    case "UNCERTAIN_DELIVERY_NOT_RETRYABLE":
    case "DELIVERY_NOT_RETRYABLE":
    case "CONTACT_CHANGED":
    case "FEE_INSTALLMENT_SETTLED":
    case "CONTEXT_REFERENCE_INVALID":
    case "CONTEXT_TARGETS_UNAVAILABLE":
    case "COMMUNICATION_CREDITS_INSUFFICIENT":
    case "COMMUNICATION_ALLOWANCE_POLICY_CHANGE_UNRESOLVED":
      return "conflict"
    case "EXTERNAL_DELIVERY_UNAVAILABLE":
      return "external_unavailable"
    case "CONSENT_KEY_UNAVAILABLE":
    case "CREDENTIAL_KEY_UNAVAILABLE":
      return "service_unavailable"
    case "NOT_FOUND":
      return "not_found"
    case "VALIDATION_ERROR":
    case "INVALID_EVIDENCE":
    case "CUSTOM_CHANNEL_NOT_PERMITTED":
    case "BULK_LIMIT_EXCEEDED":
    case "CONTEXT_CATEGORY_MISMATCH":
    case "CONTEXT_TARGET_MISMATCH":
    case "CONTEXT_AUDIENCE_LIMIT_EXCEEDED":
    case "CONTEXT_RESOURCE_UNAVAILABLE":
    case "TARGETS_REQUIRED":
    case "RECIPIENT_CATEGORIES_REQUIRED":
      return "validation"
    default:
      if (error instanceof HttpError) {
        if (error.status === 403) return "permission_denied"
        if (error.status === 404) return "not_found"
        if (error.status === 409) return "conflict"
        if (error.status === 503) return "service_unavailable"
        if (error.status === 400) return "validation"
      }
      return "unknown"
  }
}

export function isCommunicationPermissionError(error: unknown): boolean {
  return classifyCommunicationError(error) === "permission_denied"
}

export function isCommunicationSubscriptionError(error: unknown): boolean {
  const kind = classifyCommunicationError(error)
  return kind === "subscription_required" || kind === "entitlement_disabled"
}

export function getCommunicationErrorMessage(
  error: unknown,
  fallback = "The communication request failed. Try again."
): string {
  if (!(error instanceof HttpError)) {
    return error instanceof Error && error.message ? error.message : fallback
  }

  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }

  if (error.code && COMMUNICATION_ERROR_MESSAGES[error.code]) {
    return COMMUNICATION_ERROR_MESSAGES[error.code]
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  return error.message || fallback
}
