"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  activateBatch,
  archiveBatch,
  cancelBatch,
  completeBatch,
  createBatch,
  updateBatch,
} from "../api"
import { batchQueryKeys } from "../keys"
import type {
  AcademicBatch,
  CreateBatchInput,
  UpdateBatchInput,
} from "../types"

function requireActiveInstituteId(): string {
  const state = useInstituteStore.getState()
  if (state.isSwitching) {
    throw new HttpError("Institute context is transitioning. Try again.", {
      code: "INSTITUTE_CONTEXT_TRANSITIONING",
    })
  }
  if (!state.activeInstituteId) {
    throw new HttpError("An active institute must be selected.", {
      code: "INSTITUTE_CONTEXT_MISSING",
    })
  }
  return state.activeInstituteId
}

export async function refreshBatchQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: { updatedBatch?: AcademicBatch }
): Promise<void> {
  if (options?.updatedBatch) {
    queryClient.setQueryData(
      batchQueryKeys.detail(instituteId, options.updatedBatch.id),
      options.updatedBatch
    )
  }

  await queryClient.invalidateQueries({
    queryKey: batchQueryKeys.root(instituteId),
  })
}

export function useCreateBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateBatchInput) => {
      const instituteId = requireActiveInstituteId()
      return createBatch(instituteId, input)
    },
    onSuccess: (batch) =>
      refreshBatchQueries(queryClient, batch.institute_id, {
        updatedBatch: batch,
      }),
  })
}

export function useUpdateBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      batchId,
      input,
    }: {
      batchId: string
      input: UpdateBatchInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateBatch(instituteId, batchId, input)
    },
    onSuccess: (batch) =>
      refreshBatchQueries(queryClient, batch.institute_id, {
        updatedBatch: batch,
      }),
  })
}

export function useActivateBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (batchId: string) => {
      const instituteId = requireActiveInstituteId()
      return activateBatch(instituteId, batchId)
    },
    onSuccess: (batch) =>
      refreshBatchQueries(queryClient, batch.institute_id, {
        updatedBatch: batch,
      }),
  })
}

export function useCompleteBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (batchId: string) => {
      const instituteId = requireActiveInstituteId()
      return completeBatch(instituteId, batchId)
    },
    onSuccess: (batch) =>
      refreshBatchQueries(queryClient, batch.institute_id, {
        updatedBatch: batch,
      }),
  })
}

export function useCancelBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (batchId: string) => {
      const instituteId = requireActiveInstituteId()
      return cancelBatch(instituteId, batchId)
    },
    onSuccess: (batch) =>
      refreshBatchQueries(queryClient, batch.institute_id, {
        updatedBatch: batch,
      }),
  })
}

export function useArchiveBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (batchId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveBatch(instituteId, batchId)
    },
    onSuccess: (batch) =>
      refreshBatchQueries(queryClient, batch.institute_id, {
        updatedBatch: batch,
      }),
  })
}
