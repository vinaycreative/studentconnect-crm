import { HttpError } from "@/lib/http"

const EXAM_ERROR_MESSAGES: Record<string, string> = {
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  INSTITUTE_CONTEXT_REQUIRED: "Select an active institute before continuing.",
  PERMISSION_DENIED: "You do not have permission to perform this examination action.",
  BRANCH_ACCESS_DENIED:
    "One or more participating batches are outside your branch access.",
  PROFESSOR_BATCH_SCOPE_DENIED:
    "Professors can only manage examinations for batches they actively teach during the exam period.",
  EXAM_SCOPE_DENIED:
    "You do not have access to all participating batches for this examination.",
  ENTITLEMENT_DISABLED:
    "Academic management is disabled on your current subscription plan.",
  SUBSCRIPTION_REQUIRED:
    "An active subscription or trial is required to manage examinations.",
  INSTITUTE_NOT_ACTIVE:
    "This institute must be active to make examination changes.",
  EXAM_NOT_FOUND: "This examination could not be found in the active institute.",
  EXAM_PAPER_NOT_FOUND: "This examination paper could not be found.",
  EXAM_IMMUTABLE:
    "Once scheduled or published, examination details, configuration, batches, and papers cannot be edited.",
  EXAM_TRANSITION_INVALID:
    "This examination cannot move to that status from its current state.",
  INVALID_EXAM_STATE:
    "This examination cannot be changed in its current state.",
  EXAM_BATCHES_REQUIRED:
    "Add at least one participating batch before scheduling or publishing.",
  EXAM_BATCH_INVALID:
    "One or more selected batches are ineligible (batches must be upcoming or active in an active course available at that branch).",
  DUPLICATE_EXAM_BATCH:
    "A batch can only participate once in an examination.",
  EXAM_PAPERS_REQUIRED:
    "Add at least one paper before scheduling or publishing.",
  EXAM_PAPER_TIME_REQUIRED:
    "Every paper needs both a start time and an end time before scheduling.",
  EXAM_PAPER_TIME_INVALID: "Each paper's end time must be after its start time.",
  EXAM_PAPER_OUTSIDE_PERIOD:
    "Each paper's schedule must fall within the examination start and end dates in the institute timezone.",
  EXAM_MARKS_INVALID:
    "Max marks must be positive and passing marks must be between 0 and max marks.",
  EXAM_SUBJECT_INVALID:
    "Each linked subject must be an active subject in this institute.",
  EXAM_SUBJECT_COURSE_MISMATCH:
    "Each linked paper subject must be assigned to every participating batch's course.",
  EXAM_ACTION_INVALID: "That examination action is not supported.",
  BATCH_ASSIGNMENT_MISMATCH:
    "A student's batch assignment does not match the enrollment for this examination roster.",
  // BE-15 / BE-16 online examination errors
  ONLINE_EXAM_REQUIRED:
    "Configure this examination as an online exam before using online publication.",
  EXAM_PURPOSE_INVALID:
    "Examination purpose must be competitive or practice.",
  EXAM_CONFIGURATION_INVALID:
    "Check the availability window, duration, and attempt limits.",
  EXAM_AVAILABILITY_REQUIRED:
    "Set both availability start and end times before publishing an online examination.",
  EXAM_QUESTIONS_REQUIRED:
    "At least one active question must be linked before publishing this online examination. Add questions using the Question Builder (FE-13).",
  EXAM_PAPER_QUESTIONS_REQUIRED:
    "Every paper must have at least one linked question before publishing this online examination.",
  EXAM_QUESTIONS_INVALID:
    "Question selection payload is invalid.",
  // BE-18 rankings & rewards errors
  RANKING_NOT_FINALIZED:
    "Rankings have not been finalized for this scope yet.",
  EXAM_RESULTS_INCOMPLETE:
    "All eligible results must be complete before finalizing rankings.",
  REWARD_CONFIGURATION_CLOSED:
    "Rewards can only be added or changed on draft examinations with rankings enabled.",
  REWARD_SCOPE_NOT_ENABLED:
    "Enable this scope in ranking configuration before adding rewards for it.",
  REWARD_SCOPE_INVALID:
    "The selected batch or branch is not part of this examination.",
  EXAM_REWARD_NOT_FOUND:
    "This examination reward could not be found or is no longer editable.",
  EXAM_REWARD_ACTION_INVALID:
    "That reward action is not supported.",
  EXAM_REWARD_AWARD_NOT_FOUND:
    "This reward award record could not be found.",
  EXAM_REWARD_AWARD_TRANSITION_INVALID:
    "This reward award cannot transition from its current status.",
  VALIDATION_ERROR: "Review the examination fields and try again.",
}

export function getExamErrorCode(error: unknown): string | undefined {
  return error instanceof HttpError ? error.code : undefined
}

export function isRouteUnavailableError(error: unknown): boolean {
  return error instanceof HttpError && error.status === 404 && error.code === "NOT_FOUND"
}

export function getExamErrorMessage(
  error: unknown,
  fallback = "The examination request failed. Please try again."
): string {
  if (error instanceof HttpError) {
    if (error.status === 404 && error.code === "NOT_FOUND") {
      return "This endpoint is not available on the connected backend server. Verify the backend includes BE-15 through BE-20."
    }
    if (error.code && EXAM_ERROR_MESSAGES[error.code]) {
      return EXAM_ERROR_MESSAGES[error.code]
    }
    return error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}
