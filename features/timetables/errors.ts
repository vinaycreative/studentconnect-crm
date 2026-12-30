import { getSharedSubscriptionErrorMessage } from "@/features/subscriptions/errors"
import { HttpError } from "@/lib/http"

const TIMETABLE_ERROR_MESSAGES: Record<string, string> = {
  PERMISSION_DENIED: "You do not have permission to manage academic timetables.",
  BRANCH_ACCESS_DENIED: "You do not have access to this batch's branch.",
  SUBSCRIPTION_REQUIRED: "An active subscription or trial is required for timetable changes.",
  ENTITLEMENT_DISABLED: "Academic management is disabled on this subscription.",
  INSTITUTE_NOT_ACTIVE: "Timetables cannot be changed while the institute is inactive.",
  SCHEDULE_CONFLICT: "This schedule overlaps another batch, teacher, or classroom booking.",
  PROFESSOR_ASSIGNMENT_REQUIRED: "Assign this teacher to the batch and subject before scheduling.",
  SUBJECT_NOT_IN_BATCH_COURSE: "This subject is not available for the selected batch's course.",
  BATCH_NOT_ASSIGNABLE: "This batch cannot receive a timetable in its current status.",
  CLASSROOM_NOT_AVAILABLE: "This classroom is unavailable for the selected time.",
  CLASSROOM_NOT_ACTIVE: "Choose an active classroom for this schedule.",
  BRANCH_NOT_ACTIVE: "Choose a batch in an active branch.",
  TIMETABLE_ARCHIVED: "Archived timetables cannot be changed or reactivated.",
  TIMETABLE_NOT_ACTIVE: "Only active timetables can be deactivated or generated.",
  TIMETABLE_NOT_INACTIVE: "Only inactive timetables can be reactivated.",
  VALIDATION_ERROR: "Check the schedule fields and try again.",
}

export function getTimetableErrorMessage(error: unknown, fallback = "Couldn't complete the timetable request."): string {
  if (!(error instanceof HttpError)) {
    return fallback
  }
  if (error.code === "SUBSCRIPTION_READ_ONLY") {
    return getSharedSubscriptionErrorMessage(error) ?? fallback
  }
  return TIMETABLE_ERROR_MESSAGES[error.code ?? ""] ?? error.message ?? fallback
}

export function getTimetableErrorCode(error: unknown): string | null {
  return error instanceof HttpError ? error.code ?? null : null
}
