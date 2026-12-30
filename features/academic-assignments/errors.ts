import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const messages: Record<string, string> = {
  PERMISSION_DENIED: "You do not have permission to manage assignments.",
  BRANCH_ACCESS_DENIED: "This assignment is outside your branch access.",
  PROFESSOR_ASSIGNMENT_REQUIRED: "Teachers can manage assignments only for batches and subjects they are assigned to.",
  SUBSCRIPTION_REQUIRED: "An active subscription or trial is required to manage assignments.",
  ENTITLEMENT_DISABLED: "Academic management is disabled for this institute.",
  ENTITLEMENT_LIMIT_EXCEEDED: "Assignment or storage limit reached for your current subscription.",
  FILE_SIZE_INVALID: "The selected file exceeds the permitted per-file size limit or is invalid.",
  FILE_TYPE_NOT_ALLOWED: "This file type is not supported for upload.",
  ASSIGNMENT_MUST_BE_DRAFT: "Only draft assignments can be edited.",
  ASSIGNMENT_TARGETS_LOCKED: "This assignment audience is locked after publication.",
  PUBLISHED_BATCH_TARGETS_LOCKED: "Published batch targets cannot be changed. You may add an eligible individual enrollment.",
  ASSIGNMENT_TARGET_REQUIRED: "Choose at least one batch or eligible enrollment before publishing.",
  ASSIGNMENT_TARGET_NOT_ELIGIBLE: "One or more selected targets are not eligible for this assignment.",
  INVALID_ASSIGNMENT_TRANSITION: "This assignment cannot move to that status.",
  ENROLLMENT_NOT_ELIGIBLE: "This enrollment is not eligible for the assignment.",
  FILE_NOT_AVAILABLE: "One or more private file references are unavailable.",
  VALIDATION_ERROR: "Review the assignment details and try again.",
  INVALID_MARKS: "Marks must be between zero and the assignment maximum.",
  UNGRADED_ASSIGNMENT: "This assignment has no maximum marks, so marks cannot be entered.",
  SUBMISSION_NOT_FOUND: "This submission is no longer available.",
}

export function getAssignmentErrorMessage(error: unknown, fallback = "The assignment request failed. Please try again.") {
  const shared = getSharedSubscriptionErrorMessage(error)
  if (shared && error instanceof HttpError && error.code === "SUBSCRIPTION_READ_ONLY") return shared
  if (error instanceof HttpError) return messages[error.code ?? ""] ?? error.message ?? fallback
  return error instanceof Error ? error.message : fallback
}
