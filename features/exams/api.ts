import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  analyticsAttemptModeSchema,
  bankQuestionResponseSchema,
  bankQuestionsListResponseSchema,
  cancelExamPayloadSchema,
  cancelRewardPayloadSchema,
  configureOnlineExamResponseSchema,
  createBankQuestionPayloadSchema,
  createExamPayloadSchema,
  createExamRewardPayloadSchema,
  examDetailResponseSchema,
  examEligibilityParamsSchema,
  examEligibilityResponseSchema,
  examListResponseSchema,
  examMutationResponseSchema,
  examRewardResponseSchema,
  examRewardsListResponseSchema,
  finalizeRankingsPayloadSchema,
  leaderboardParamsSchema,
  leaderboardResponseSchema,
  normalizeListExamsParams,
  onlineExamConfigurationSchema,
  publishOnlineResponseSchema,
  questionAnalyticsResponseSchema,
  rankingConfigPayloadSchema,
  replaceExamBatchesPayloadSchema,
  replaceExamPapersPayloadSchema,
  rewardAwardActionSchema,
  setPaperQuestionsPayloadSchema,
  setPaperQuestionsResponseSchema,
  updateExamPayloadSchema,
  updateExamRewardPayloadSchema,
} from "./schema"
import type {
  AcademicExam,
  AnalyticsAttemptMode,
  BankQuestion,
  CancelExamInput,
  CreateBankQuestionInput,
  CreateExamInput,
  CreateExamRewardInput,
  ExamEligibilityParams,
  ExamEligibilityResult,
  ExamMutationResult,
  ExamPaperInput,
  ExamReward,
  ExamsListResult,
  FinalizeRankingsInput,
  LeaderboardParams,
  LeaderboardResult,
  ListExamsParams,
  OnlineExamConfigInput,
  PaperQuestionLinkInput,
  PublishOnlineResult,
  QuestionAnalyticsResult,
  RankingConfigInput,
  RewardAwardAction,
  UpdateExamInput,
  UpdateExamRewardInput,
} from "./types"

const uuidSchema = z.string().uuid()

function ensureApiConfigured() {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError("API base URL is not configured.", {
      code: "CONFIG_ERROR",
    })
  }
}

function examPath(instituteId: string, suffix = "") {
  return `/institutes/${uuidSchema.parse(instituteId)}/academic-exams${suffix}`
}

function questionsPath(instituteId: string) {
  return `/institutes/${uuidSchema.parse(instituteId)}/academic-questions`
}

// ---------------------------------------------------------------------------
// BE-11 Examination CRUD & Lifecycle
// ---------------------------------------------------------------------------

export async function listExams(
  instituteId: string,
  params?: ListExamsParams,
  options?: { signal?: AbortSignal }
): Promise<ExamsListResult> {
  ensureApiConfigured()
  const validatedParams = normalizeListExamsParams(params)
  const { data } = await http.get(examPath(instituteId), {
    params: validatedParams,
    signal: options?.signal,
    instituteId,
  })
  const parsed = examListResponseSchema.parse(data)
  return {
    exams: parsed.data.exams,
    pagination: parsed.pagination,
  }
}

export async function getExamDetails(
  instituteId: string,
  examId: string,
  options?: { signal?: AbortSignal }
): Promise<AcademicExam> {
  ensureApiConfigured()
  const { data } = await http.get(
    examPath(instituteId, `/${uuidSchema.parse(examId)}`),
    { signal: options?.signal, instituteId }
  )
  return examDetailResponseSchema.parse(data).data.exam
}

export async function getExamEligibility(
  instituteId: string,
  examId: string,
  params?: ExamEligibilityParams,
  options?: { signal?: AbortSignal }
): Promise<ExamEligibilityResult> {
  ensureApiConfigured()
  const validatedParams = examEligibilityParamsSchema.parse(params ?? {})
  const { data } = await http.get(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/eligibility`),
    { params: validatedParams, signal: options?.signal, instituteId }
  )
  const parsed = examEligibilityResponseSchema.parse(data)
  return {
    students: parsed.data.students,
    snapshot: parsed.data.snapshot,
    pagination: parsed.pagination,
  }
}

export async function createExam(
  instituteId: string,
  input: CreateExamInput
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const payload = createExamPayloadSchema.parse(input)
  const { data } = await http.post(examPath(instituteId), payload, {
    instituteId,
  })
  return examMutationResponseSchema.parse(data).data
}

export async function updateExam(
  instituteId: string,
  examId: string,
  input: UpdateExamInput
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const payload = updateExamPayloadSchema.parse(input)
  const { data } = await http.patch(
    examPath(instituteId, `/${uuidSchema.parse(examId)}`),
    payload,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

export async function replaceExamBatches(
  instituteId: string,
  examId: string,
  batches: string[]
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const payload = replaceExamBatchesPayloadSchema.parse({ batches })
  const { data } = await http.put(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/batches`),
    payload,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

export async function replaceExamPapers(
  instituteId: string,
  examId: string,
  papers: ExamPaperInput[]
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const payload = replaceExamPapersPayloadSchema.parse({ papers })
  const { data } = await http.put(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/papers`),
    payload,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

export async function scheduleExam(
  instituteId: string,
  examId: string
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/schedule`),
    undefined,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

export async function startExam(
  instituteId: string,
  examId: string
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/start`),
    undefined,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

export async function completeExam(
  instituteId: string,
  examId: string
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/complete`),
    undefined,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

export async function cancelExam(
  instituteId: string,
  examId: string,
  input?: CancelExamInput
): Promise<ExamMutationResult> {
  ensureApiConfigured()
  const payload = cancelExamPayloadSchema.parse(input ?? {})
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/cancel`),
    payload,
    { instituteId }
  )
  return examMutationResponseSchema.parse(data).data
}

// ---------------------------------------------------------------------------
// BE-15 / BE-16 Online Configuration, Question Selection & Analytics
// ---------------------------------------------------------------------------

export async function configureOnlineExam(
  instituteId: string,
  examId: string,
  input: OnlineExamConfigInput
) {
  ensureApiConfigured()
  const payload = onlineExamConfigurationSchema.parse(input)
  const { data } = await http.put(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/configuration`),
    payload,
    { instituteId }
  )
  return configureOnlineExamResponseSchema.parse(data).data
}

export async function listBankQuestions(
  instituteId: string,
  subjectId?: string | null,
  options?: { signal?: AbortSignal }
): Promise<BankQuestion[]> {
  ensureApiConfigured()
  const params = subjectId ? { subject_id: uuidSchema.parse(subjectId) } : undefined
  const { data } = await http.get(questionsPath(instituteId), {
    params,
    signal: options?.signal,
    instituteId,
  })
  return bankQuestionsListResponseSchema.parse(data).data.questions
}

export async function createBankQuestion(
  instituteId: string,
  input: CreateBankQuestionInput
): Promise<BankQuestion> {
  ensureApiConfigured()
  const payload = createBankQuestionPayloadSchema.parse(input)
  const { data } = await http.post(questionsPath(instituteId), payload, {
    instituteId,
  })
  return bankQuestionResponseSchema.parse(data).data.question
}

export async function setPaperQuestions(
  instituteId: string,
  examId: string,
  paperId: string,
  questions: PaperQuestionLinkInput[]
) {
  ensureApiConfigured()
  const payload = setPaperQuestionsPayloadSchema.parse({ questions })
  const { data } = await http.put(
    examPath(
      instituteId,
      `/${uuidSchema.parse(examId)}/papers/${uuidSchema.parse(paperId)}/questions`
    ),
    payload,
    { instituteId }
  )
  return setPaperQuestionsResponseSchema.parse(data).data
}

export async function publishOnlineExam(
  instituteId: string,
  examId: string
): Promise<PublishOnlineResult> {
  ensureApiConfigured()
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/publish-online`),
    undefined,
    { instituteId }
  )
  return publishOnlineResponseSchema.parse(data).data
}

export async function getQuestionAnalytics(
  instituteId: string,
  examId: string,
  attempts: AnalyticsAttemptMode = "all",
  options?: { signal?: AbortSignal }
): Promise<QuestionAnalyticsResult> {
  ensureApiConfigured()
  const validatedAttempts = analyticsAttemptModeSchema.parse(attempts)
  const { data } = await http.get(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/question-analytics`),
    { params: { attempts: validatedAttempts }, signal: options?.signal, instituteId }
  )
  return questionAnalyticsResponseSchema.parse(data).data
}

// ---------------------------------------------------------------------------
// BE-18 Rankings & Rewards
// ---------------------------------------------------------------------------

export async function configureExamRankings(
  instituteId: string,
  examId: string,
  input: RankingConfigInput
) {
  ensureApiConfigured()
  const payload = rankingConfigPayloadSchema.parse(input)
  const { data } = await http.put(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/rankings`),
    payload,
    { instituteId }
  )
  return data
}

export async function finalizeExamRankings(
  instituteId: string,
  examId: string,
  input?: FinalizeRankingsInput
) {
  ensureApiConfigured()
  const payload = finalizeRankingsPayloadSchema.parse(input ?? {})
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/rankings/finalize`),
    payload,
    { instituteId }
  )
  return data
}

export async function getExamLeaderboard(
  instituteId: string,
  examId: string,
  params: LeaderboardParams,
  options?: { signal?: AbortSignal }
): Promise<LeaderboardResult> {
  ensureApiConfigured()
  const validated = leaderboardParamsSchema.parse(params)
  const { data } = await http.get(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/leaderboard`),
    { params: validated, signal: options?.signal, instituteId }
  )
  return leaderboardResponseSchema.parse(data)
}

export async function listExamRewards(
  instituteId: string,
  examId: string,
  options?: { signal?: AbortSignal }
): Promise<ExamReward[]> {
  ensureApiConfigured()
  const { data } = await http.get(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/rewards`),
    { signal: options?.signal, instituteId }
  )
  return examRewardsListResponseSchema.parse(data).data.rewards
}

export async function createExamReward(
  instituteId: string,
  examId: string,
  input: CreateExamRewardInput
): Promise<ExamReward> {
  ensureApiConfigured()
  const payload = createExamRewardPayloadSchema.parse(input)
  const { data } = await http.post(
    examPath(instituteId, `/${uuidSchema.parse(examId)}/rewards`),
    payload,
    { instituteId }
  )
  return examRewardResponseSchema.parse(data).data.reward
}

export async function updateExamReward(
  instituteId: string,
  examId: string,
  rewardId: string,
  input: UpdateExamRewardInput
): Promise<ExamReward> {
  ensureApiConfigured()
  const payload = updateExamRewardPayloadSchema.parse(input)
  const { data } = await http.patch(
    examPath(
      instituteId,
      `/${uuidSchema.parse(examId)}/rewards/${uuidSchema.parse(rewardId)}`
    ),
    payload,
    { instituteId }
  )
  return examRewardResponseSchema.parse(data).data.reward
}

export async function deleteExamReward(
  instituteId: string,
  examId: string,
  rewardId: string
) {
  ensureApiConfigured()
  const { data } = await http.delete(
    examPath(
      instituteId,
      `/${uuidSchema.parse(examId)}/rewards/${uuidSchema.parse(rewardId)}`
    ),
    { instituteId }
  )
  return data
}

export async function cancelExamReward(
  instituteId: string,
  examId: string,
  rewardId: string,
  reason: string
): Promise<ExamReward> {
  ensureApiConfigured()
  const payload = cancelRewardPayloadSchema.parse({ reason })
  const { data } = await http.post(
    examPath(
      instituteId,
      `/${uuidSchema.parse(examId)}/rewards/${uuidSchema.parse(rewardId)}/cancel`
    ),
    payload,
    { instituteId }
  )
  return examRewardResponseSchema.parse(data).data.reward
}

export async function manageRewardAward(
  instituteId: string,
  examId: string,
  awardId: string,
  action: RewardAwardAction,
  reason?: string
) {
  ensureApiConfigured()
  const validatedAction = rewardAwardActionSchema.parse(action)
  const body =
    validatedAction === "cancel"
      ? cancelRewardPayloadSchema.parse({ reason: reason ?? "" })
      : undefined
  const { data } = await http.post(
    examPath(
      instituteId,
      `/${uuidSchema.parse(examId)}/reward-awards/${uuidSchema.parse(awardId)}/${validatedAction}`
    ),
    body,
    { instituteId }
  )
  return data
}
