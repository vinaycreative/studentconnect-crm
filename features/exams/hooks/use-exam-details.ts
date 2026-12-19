"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  getExamDetails,
  getExamEligibility,
  getExamLeaderboard,
  getQuestionAnalytics,
  listBankQuestions,
  listExamRewards,
} from "../api"
import { examQueryKeys } from "../keys"
import type {
  AnalyticsAttemptMode,
  ExamEligibilityParams,
  LeaderboardParams,
} from "../types"
import { shouldRetryExamQuery } from "./use-exams"

export function useExamDetails(
  examId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: examQueryKeys.detail(instituteId, examId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!examId) {
        throw new HttpError("Examination UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getExamDetails(instituteId, examId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(examId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryExamQuery,
  })
}

export function useExamEligibility(
  examId: string | null | undefined,
  params?: ExamEligibilityParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: examQueryKeys.eligibility(instituteId, examId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!examId) {
        throw new HttpError("Examination UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getExamEligibility(instituteId, examId, params, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(examId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    retry: shouldRetryExamQuery,
  })
}

export function useBankQuestions(
  subjectId?: string | null,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: examQueryKeys.bankQuestions(instituteId, subjectId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listBankQuestions(instituteId, subjectId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryExamQuery,
  })
}

export function useQuestionAnalytics(
  examId: string | null | undefined,
  attempts: AnalyticsAttemptMode = "all",
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: examQueryKeys.questionAnalytics(instituteId, examId, attempts),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!examId) {
        throw new HttpError("Examination UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getQuestionAnalytics(instituteId, examId, attempts, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(examId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryExamQuery,
  })
}

export function useExamRewards(
  examId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: examQueryKeys.rewards(instituteId, examId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!examId) {
        throw new HttpError("Examination UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return listExamRewards(instituteId, examId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(examId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryExamQuery,
  })
}

export function useExamLeaderboard(
  examId: string | null | undefined,
  params: LeaderboardParams | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: examQueryKeys.leaderboard(instituteId, examId, params ?? undefined),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!examId || !params) {
        throw new HttpError("Examination and ranking scope are required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getExamLeaderboard(instituteId, examId, params, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(examId) &&
      Boolean(params) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    retry: shouldRetryExamQuery,
  })
}
