"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  cancelExam,
  cancelExamReward,
  completeExam,
  configureExamRankings,
  configureOnlineExam,
  createBankQuestion,
  createExam,
  createExamReward,
  deleteExamReward,
  finalizeExamRankings,
  manageRewardAward,
  publishOnlineExam,
  replaceExamBatches,
  replaceExamPapers,
  scheduleExam,
  setPaperQuestions,
  startExam,
  updateExam,
  updateExamReward,
} from "../api"
import { examQueryKeys } from "../keys"
import type {
  AcademicExam,
  CancelExamInput,
  CreateBankQuestionInput,
  CreateExamInput,
  CreateExamRewardInput,
  ExamPaperInput,
  FinalizeRankingsInput,
  OnlineExamConfigInput,
  PaperQuestionLinkInput,
  RankingConfigInput,
  RewardAwardAction,
  UpdateExamInput,
  UpdateExamRewardInput,
} from "../types"

function requireInstituteId(instituteId: string | null): string {
  if (!instituteId) {
    throw new HttpError("Active institute UUID is required.", {
      code: "INSTITUTE_CONTEXT_MISSING",
    })
  }
  return instituteId
}

export async function refreshExamQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string,
  exam?: AcademicExam
) {
  if (exam) {
    queryClient.setQueryData(examQueryKeys.detail(instituteId, exam.id), exam)
  }
  await queryClient.invalidateQueries({
    queryKey: examQueryKeys.root(instituteId),
  })
}

export function useCreateExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateExamInput) =>
      createExam(requireInstituteId(instituteId), input),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useUpdateExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ examId, input }: { examId: string; input: UpdateExamInput }) =>
      updateExam(requireInstituteId(instituteId), examId, input),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useReplaceExamBatches() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ examId, batches }: { examId: string; batches: string[] }) =>
      replaceExamBatches(requireInstituteId(instituteId), examId, batches),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useReplaceExamPapers() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      papers,
    }: {
      examId: string
      papers: ExamPaperInput[]
    }) => replaceExamPapers(requireInstituteId(instituteId), examId, papers),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useConfigureOnlineExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      input,
    }: {
      examId: string
      input: OnlineExamConfigInput
    }) => configureOnlineExam(requireInstituteId(instituteId), examId, input),
    onSuccess: async () => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId)
    },
  })
}

export function useCreateBankQuestion() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateBankQuestionInput) =>
      createBankQuestion(requireInstituteId(instituteId), input),
    onSuccess: async () => {
      if (!instituteId) return
      await queryClient.invalidateQueries({
        queryKey: [...examQueryKeys.bankQuestions(instituteId).slice(0, -1)],
      })
    },
  })
}

export function useSetPaperQuestions() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      paperId,
      questions,
    }: {
      examId: string
      paperId: string
      questions: PaperQuestionLinkInput[]
    }) =>
      setPaperQuestions(
        requireInstituteId(instituteId),
        examId,
        paperId,
        questions
      ),
    onSuccess: async () => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId)
    },
  })
}

export function usePublishOnlineExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (examId: string) =>
      publishOnlineExam(requireInstituteId(instituteId), examId),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useScheduleExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (examId: string) =>
      scheduleExam(requireInstituteId(instituteId), examId),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useStartExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (examId: string) =>
      startExam(requireInstituteId(instituteId), examId),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useCompleteExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (examId: string) =>
      completeExam(requireInstituteId(instituteId), examId),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useCancelExam() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      input,
    }: {
      examId: string
      input?: CancelExamInput
    }) => cancelExam(requireInstituteId(instituteId), examId, input),
    onSuccess: async (result) => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId, result.exam)
    },
  })
}

export function useConfigureExamRankings() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      input,
    }: {
      examId: string
      input: RankingConfigInput
    }) => configureExamRankings(requireInstituteId(instituteId), examId, input),
    onSuccess: async () => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId)
    },
  })
}

export function useFinalizeExamRankings() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      input,
    }: {
      examId: string
      input?: FinalizeRankingsInput
    }) => finalizeExamRankings(requireInstituteId(instituteId), examId, input),
    onSuccess: async () => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId)
    },
  })
}

export function useCreateExamReward() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      input,
    }: {
      examId: string
      input: CreateExamRewardInput
    }) => createExamReward(requireInstituteId(instituteId), examId, input),
    onSuccess: async (_, variables) => {
      if (!instituteId) return
      await queryClient.invalidateQueries({
        queryKey: examQueryKeys.rewards(instituteId, variables.examId),
      })
    },
  })
}

export function useUpdateExamReward() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      rewardId,
      input,
    }: {
      examId: string
      rewardId: string
      input: UpdateExamRewardInput
    }) =>
      updateExamReward(
        requireInstituteId(instituteId),
        examId,
        rewardId,
        input
      ),
    onSuccess: async (_, variables) => {
      if (!instituteId) return
      await queryClient.invalidateQueries({
        queryKey: examQueryKeys.rewards(instituteId, variables.examId),
      })
    },
  })
}

export function useDeleteExamReward() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ examId, rewardId }: { examId: string; rewardId: string }) =>
      deleteExamReward(requireInstituteId(instituteId), examId, rewardId),
    onSuccess: async (_, variables) => {
      if (!instituteId) return
      await queryClient.invalidateQueries({
        queryKey: examQueryKeys.rewards(instituteId, variables.examId),
      })
    },
  })
}

export function useCancelExamReward() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      rewardId,
      reason,
    }: {
      examId: string
      rewardId: string
      reason: string
    }) =>
      cancelExamReward(
        requireInstituteId(instituteId),
        examId,
        rewardId,
        reason
      ),
    onSuccess: async (_, variables) => {
      if (!instituteId) return
      await queryClient.invalidateQueries({
        queryKey: examQueryKeys.rewards(instituteId, variables.examId),
      })
    },
  })
}

export function useManageRewardAward() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      examId,
      awardId,
      action,
      reason,
    }: {
      examId: string
      awardId: string
      action: RewardAwardAction
      reason?: string
    }) =>
      manageRewardAward(
        requireInstituteId(instituteId),
        examId,
        awardId,
        action,
        reason
      ),
    onSuccess: async () => {
      if (!instituteId) return
      await refreshExamQueries(queryClient, instituteId)
    },
  })
}
