import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const messages: Record<string, string> = {
  PERMISSION_DENIED: "You do not have permission to manage lectures.",
  BRANCH_ACCESS_DENIED: "You do not have access to this batch’s branch.",
  SUBSCRIPTION_REQUIRED: "An active subscription or trial is required for lecture changes.",
  ENTITLEMENT_DISABLED: "Academic management is disabled on this subscription.",
  PROFESSOR_ASSIGNMENT_REQUIRED: "Assign this teacher to the batch and subject before scheduling.",
  SCHEDULE_CONFLICT: "This lecture conflicts with another batch, teacher, or room booking.",
  LECTURE_NOT_CANCELLABLE: "This lecture can no longer be cancelled.",
  LECTURE_NOT_SCHEDULED: "Only a scheduled lecture can be started.",
  LECTURE_NOT_IN_PROGRESS: "Only an in-progress lecture can be completed.",
  LECTURE_NOT_RESCHEDULABLE: "This lecture can no longer be rescheduled.",
  LECTURE_HAS_ATTENDANCE: "This lecture has attendance marks and cannot be rescheduled.",
  CLASSROOM_NOT_AVAILABLE: "This room is unavailable for the selected time.",
  CLASSROOM_NOT_ACTIVE: "Choose an active room.",
  SUBJECT_NOT_IN_BATCH_COURSE: "This subject is not available for the selected batch.",
  BATCH_NOT_ASSIGNABLE: "This batch cannot receive a lecture in its current status.",
  BRANCH_NOT_ACTIVE: "Choose a batch in an active branch.",
  VALIDATION_ERROR: "Check the lecture details and try again.",
}

export function getLectureErrorMessage(error: unknown, fallback = "Couldn’t complete the lecture request.") {
  if (!(error instanceof HttpError)) return error instanceof Error ? error.message : fallback
  if (error.code === "SUBSCRIPTION_READ_ONLY") return getSharedSubscriptionErrorMessage(error) ?? fallback
  return messages[error.code ?? ""] ?? error.message ?? fallback
}
