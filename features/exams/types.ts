import type { z } from "zod"

import type {
  academicExamSchema,
  analyticsAttemptModeSchema,
  answerVisibilitySchema,
  bankQuestionSchema,
  cancelExamPayloadSchema,
  createBankQuestionPayloadSchema,
  createExamPayloadSchema,
  createExamRewardPayloadSchema,
  examAttendanceStatusSchema,
  examBatchSummarySchema,
  examCourseSummarySchema,
  examDeliveryModeSchema,
  examEligibilityParamsSchema,
  examEligibilityRowSchema,
  examFormSchema,
  examKindSchema,
  examMutationResponseSchema,
  examPaginationSchema,
  examPaperInputSchema,
  examPaperSchema,
  examPurposeSchema,
  examRewardSchema,
  examStatusSchema,
  examTypeSchema,
  finalizeRankingsPayloadSchema,
  leaderboardEntrySchema,
  leaderboardParamsSchema,
  leaderboardResponseSchema,
  listExamsParamsSchema,
  onlineExamConfigurationSchema,
  onlineExamPurposeSchema,
  paperQuestionLinkInputSchema,
  publishOnlineResponseSchema,
  questionAnalyticsItemSchema,
  questionAnalyticsResponseSchema,
  questionTypeSchema,
  rankingConfigPayloadSchema,
  rankingScopeSchema,
  rankingVisibilitySchema,
  resultVisibilitySchema,
  rewardAwardActionSchema,
  rewardAwardStatusSchema,
  rewardStatusSchema,
  updateExamPayloadSchema,
  updateExamRewardPayloadSchema,
} from "./schema"

export type ExamType = z.infer<typeof examTypeSchema>
export type ExamStatus = z.infer<typeof examStatusSchema>
export type ExamAttendanceStatus = z.infer<typeof examAttendanceStatusSchema>
export type ExamDeliveryMode = z.infer<typeof examDeliveryModeSchema>
export type ExamPurpose = z.infer<typeof examPurposeSchema>
export type OnlineExamPurpose = z.infer<typeof onlineExamPurposeSchema>
export type ExamKind = z.infer<typeof examKindSchema>
export type ResultVisibility = z.infer<typeof resultVisibilitySchema>
export type AnswerVisibility = z.infer<typeof answerVisibilitySchema>
export type RankingScope = z.infer<typeof rankingScopeSchema>
export type RankingVisibility = z.infer<typeof rankingVisibilitySchema>
export type RewardStatus = z.infer<typeof rewardStatusSchema>
export type RewardAwardStatus = z.infer<typeof rewardAwardStatusSchema>
export type RewardAwardAction = z.infer<typeof rewardAwardActionSchema>
export type QuestionType = z.infer<typeof questionTypeSchema>
export type AnalyticsAttemptMode = z.infer<typeof analyticsAttemptModeSchema>

export type ExamBatchSummary = z.infer<typeof examBatchSummarySchema>
export type ExamCourseSummary = z.infer<typeof examCourseSummarySchema>
export type ExamPaper = z.infer<typeof examPaperSchema>
export type AcademicExam = z.infer<typeof academicExamSchema>
export type ExamPagination = z.infer<typeof examPaginationSchema>
export type ExamEligibilityRow = z.infer<typeof examEligibilityRowSchema>
export type ListExamsParams = z.infer<typeof listExamsParamsSchema>
export type ExamEligibilityParams = z.infer<typeof examEligibilityParamsSchema>
export type CreateExamInput = z.infer<typeof createExamPayloadSchema>
export type UpdateExamInput = z.infer<typeof updateExamPayloadSchema>
export type ExamFormValues = z.infer<typeof examFormSchema>
export type ExamPaperInput = z.infer<typeof examPaperInputSchema>
export type CancelExamInput = z.infer<typeof cancelExamPayloadSchema>
export type ExamMutationResult = z.infer<typeof examMutationResponseSchema>["data"]

export type OnlineExamConfigInput = z.infer<typeof onlineExamConfigurationSchema>
export type PublishOnlineResult = z.infer<typeof publishOnlineResponseSchema>["data"]
export type BankQuestion = z.infer<typeof bankQuestionSchema>
export type CreateBankQuestionInput = z.infer<typeof createBankQuestionPayloadSchema>
export type PaperQuestionLinkInput = z.infer<typeof paperQuestionLinkInputSchema>
export type QuestionAnalyticsItem = z.infer<typeof questionAnalyticsItemSchema>
export type QuestionAnalyticsResult = z.infer<typeof questionAnalyticsResponseSchema>["data"]

export type RankingConfigInput = z.infer<typeof rankingConfigPayloadSchema>
export type FinalizeRankingsInput = z.infer<typeof finalizeRankingsPayloadSchema>
export type LeaderboardParams = z.infer<typeof leaderboardParamsSchema>
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>
export type LeaderboardResult = z.infer<typeof leaderboardResponseSchema>
export type ExamReward = z.infer<typeof examRewardSchema>
export type CreateExamRewardInput = z.infer<typeof createExamRewardPayloadSchema>
export type UpdateExamRewardInput = z.infer<typeof updateExamRewardPayloadSchema>

export type ExamLifecycleAction =
  | "schedule"
  | "publish_online"
  | "start"
  | "complete"
  | "cancel"

export type ExamsListResult = {
  exams: AcademicExam[]
  pagination: ExamPagination
}

export type ExamEligibilityResult = {
  students: ExamEligibilityRow[]
  snapshot: boolean
  pagination: ExamPagination
}

export const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  unit_test: "Unit test",
  monthly_test: "Monthly test",
  mock_test: "Mock test",
  midterm: "Midterm",
  final: "Final",
  other: "Other",
}

export const EXAM_KIND_LABELS: Record<ExamKind, string> = {
  offline: "Offline",
  online_competitive: "Online competitive",
  practice: "Practice test",
}

export const EXAM_KIND_DESCRIPTIONS: Record<ExamKind, string> = {
  offline:
    "Scheduled classroom or hall examination with timed subject papers and roster snapshotting.",
  online_competitive:
    "Timed online assessment with question bank selection, single attempt, and optional rankings & rewards.",
  practice:
    "Self-paced online practice test with configurable attempts and feedback. Excluded from rankings, rewards, and official results.",
}

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
}

export const EXAM_ATTENDANCE_LABELS: Record<ExamAttendanceStatus, string> = {
  pending: "Pending",
  present: "Present",
  absent: "Absent",
  excused: "Excused",
}

export const RESULT_VISIBILITY_LABELS: Record<ResultVisibility, string> = {
  immediate_score: "Immediate score",
  after_closing: "After closing",
  after_publication: "After publication",
}

export const ANSWER_VISIBILITY_LABELS: Record<AnswerVisibility, string> = {
  after_submission: "After submission",
  after_closing: "After closing",
  after_publication: "After publication",
  never: "Never",
}

export const RANKING_SCOPE_LABELS: Record<RankingScope, string> = {
  batch: "Batch",
  branch: "Branch",
  institute: "Institute",
}

export const RANKING_VISIBILITY_LABELS: Record<RankingVisibility, string> = {
  private: "Private (staff only)",
  own_rank: "Own rank only",
  full_leaderboard: "Full leaderboard",
}

export const REWARD_STATUS_LABELS: Record<RewardStatus, string> = {
  draft: "Draft",
  published: "Published",
  cancelled: "Cancelled",
}

export const REWARD_AWARD_STATUS_LABELS: Record<RewardAwardStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  distributed: "Distributed",
  cancelled: "Cancelled",
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
}
