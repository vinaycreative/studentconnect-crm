import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const permissionCodes = new Set(["PERMISSION_DENIED", "INSTITUTE_ACCESS_DENIED", "CROSS_TENANT_ACCESS_DENIED", "SUBSCRIPTION_REQUIRED", "SUBSCRIPTION_READ_ONLY", "BRANCH_ACCESS_DENIED", "BRANCH_INACTIVE", "ENTITLEMENT_DISABLED"])
export function getEnquiryErrorCode(error: unknown) { return error instanceof HttpError ? error.code : undefined }
export function isEnquiryPermissionError(error: unknown) { return error instanceof HttpError && (error.status === 403 || permissionCodes.has(error.code ?? "")) }
export function getEnquiryErrorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (!(error instanceof HttpError)) return fallback
  if (error.code === "SUBSCRIPTION_READ_ONLY") return getSharedSubscriptionErrorMessage(error) ?? fallback
  const messages: Record<string, string> = {
    VALIDATION_ERROR: "Please review the enquiry details and try again.", PERMISSION_DENIED: "You do not have permission to manage enquiries.",
    SUBSCRIPTION_REQUIRED: "An active subscription is required for enquiry management.", BRANCH_ACCESS_DENIED: "You do not have access to the selected branch.",
    BRANCH_INACTIVE: "The selected branch is inactive.", ENQUIRY_NOT_FOUND: "This enquiry was not found or is outside your access.",
    FOLLOWUP_NOT_FOUND: "This follow-up was not found.", INVALID_MEMBER: "Select an active institute member.", INVALID_COURSE: "One or more selected courses are invalid.",
    INVALID_ENQUIRY_STATE: "The backend rejected this enquiry or follow-up state.", CONVERSION_OUT_OF_SCOPE: "Enquiry conversion is handled by admissions (FE-03).",
    ENQUIRY_OPERATION_FAILED: "The enquiry operation could not be completed.",
  }
  return messages[error.code ?? ""] ?? (error.message || fallback)
}
