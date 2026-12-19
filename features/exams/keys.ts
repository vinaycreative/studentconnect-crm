import { instituteQueryKeys } from "@/features/institutes/keys"

import type {
  AnalyticsAttemptMode,
  ExamEligibilityParams,
  LeaderboardParams,
  ListExamsParams,
} from "./types"

export const examQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "academic-exams"),
  list: (
    instituteId: string | null | undefined,
    params?: ListExamsParams
  ) => instituteQueryKeys.scoped(instituteId, "academic-exams", "list", params ?? {}),
  detail: (
    instituteId: string | null | undefined,
    examId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-exams",
      "detail",
      examId ?? null
    ),
  eligibility: (
    instituteId: string | null | undefined,
    examId: string | null | undefined,
    params?: ExamEligibilityParams
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-exams",
      "eligibility",
      examId ?? null,
      params ?? {}
    ),
  bankQuestions: (
    instituteId: string | null | undefined,
    subjectId?: string | null
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-questions",
      "list",
      subjectId ?? "all"
    ),
  questionAnalytics: (
    instituteId: string | null | undefined,
    examId: string | null | undefined,
    attempts: AnalyticsAttemptMode = "all"
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-exams",
      "question-analytics",
      examId ?? null,
      attempts
    ),
  rewards: (
    instituteId: string | null | undefined,
    examId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-exams",
      "rewards",
      examId ?? null
    ),
  leaderboard: (
    instituteId: string | null | undefined,
    examId: string | null | undefined,
    params?: LeaderboardParams
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-exams",
      "leaderboard",
      examId ?? null,
      params ?? {}
    ),
} as const
