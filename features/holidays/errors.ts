import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const MESSAGES: Record<string, string> = {
  PERMISSION_DENIED: "You do not have permission to manage academic holidays.",
  BRANCH_ACCESS_DENIED: "You do not have access to the selected branch.",
  SUBSCRIPTION_REQUIRED: "An active subscription or trial is required to manage holidays.",
  ENTITLEMENT_DISABLED: "Academic management is disabled on this subscription.",
  INSTITUTE_NOT_ACTIVE: "Holidays cannot be changed while the institute is inactive.",
  BRANCH_NOT_ACTIVE: "Choose an active branch for this holiday.",
  HOLIDAY_NOT_FOUND: "This holiday could not be found. It may have been removed.",
  VALIDATION_ERROR: "Check the holiday details and try again.",
}

export function getHolidayErrorMessage(error: unknown, fallback = "Couldn't complete the holiday request.") {
  if (!(error instanceof HttpError)) return fallback
  if (error.code === "SUBSCRIPTION_READ_ONLY") return getSharedSubscriptionErrorMessage(error) ?? fallback
  return MESSAGES[error.code ?? ""] ?? error.message ?? fallback
}
