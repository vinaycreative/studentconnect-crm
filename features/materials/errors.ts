import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const messages: Record<string, string> = {
  PERMISSION_DENIED: "You do not have permission to manage academic materials.",
  BRANCH_ACCESS_DENIED: "You do not have access to one or more selected branches.",
  SUBSCRIPTION_REQUIRED: "An active subscription or trial is required to change materials.",
  ENTITLEMENT_DISABLED: "Academic management is disabled on this subscription.",
  ENTITLEMENT_LIMIT_EXCEEDED: "Storage limit reached for your current subscription. Free up space before uploading more files.",
  FILE_SIZE_INVALID: "The selected file exceeds the permitted per-file size limit or is invalid.",
  FILE_TYPE_NOT_ALLOWED: "This file type is not supported for upload.",
  PROFESSOR_ASSIGNMENT_REQUIRED: "Teachers can manage materials only for batches they are assigned to.",
  ENROLLMENT_NOT_ELIGIBLE: "The selected audience is not eligible for this material.",
  FILE_NOT_AVAILABLE: "The selected private file reference is unavailable or not authorized.",
  MATERIAL_NOT_FOUND: "This material could not be found.",
  INSTITUTE_NOT_ACTIVE: "Materials cannot be changed while the institute is inactive.",
  VALIDATION_ERROR: "Check the material details and audience, then try again.",
}
export function getMaterialErrorMessage(error: unknown, fallback = "Couldn't complete the material request.") {
  if (error instanceof HttpError && error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }
  return error instanceof HttpError ? messages[error.code ?? ""] ?? error.message ?? fallback : fallback
}
