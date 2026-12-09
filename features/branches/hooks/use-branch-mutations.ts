"use client"

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query"

import { instituteQueryKeys } from "@/features/institutes/keys"
import { useInstituteStore } from "@/features/institutes/store"
import { subscriptionQueryKeys } from "@/features/subscriptions"
import { HttpError } from "@/lib/http"

import {
  activateBranch,
  archiveBranch,
  createBranch,
  deactivateBranch,
  setDefaultBranch,
  updateBranch,
} from "../api"
import { branchQueryKeys } from "../keys"
import type {
  BranchLifecycleReplacementInput,
  CreateBranchInput,
  InstituteBranch,
  UpdateBranchInput,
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

export async function refreshBranchRelatedQueries(
  queryClient: QueryClient,
  instituteId: string,
  updatedBranch?: InstituteBranch
): Promise<void> {
  if (updatedBranch) {
    queryClient.setQueryData(
      branchQueryKeys.detail(instituteId, updatedBranch.id),
      updatedBranch
    )
  }

  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: branchQueryKeys.root(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: instituteQueryKeys.scoped(instituteId, "me", "authorization"),
    }),
    queryClient.invalidateQueries({
      queryKey: subscriptionQueryKeys.all,
    }),
  ])
}

export function useCreateBranch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateBranchInput) => {
      const instituteId = requireActiveInstituteId()
      return createBranch(instituteId, input)
    },
    onSuccess: (branch) => {
      void refreshBranchRelatedQueries(
        queryClient,
        branch.institute_id,
        branch
      )
    },
  })
}

export function useUpdateBranch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      branchId,
      input,
    }: {
      branchId: string
      input: UpdateBranchInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateBranch(instituteId, branchId, input)
    },
    onSuccess: (branch) => {
      void refreshBranchRelatedQueries(
        queryClient,
        branch.institute_id,
        branch
      )
    },
  })
}

export function useDeactivateBranch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      branchId,
      replacementBranchId,
    }: {
      branchId: string
      replacementBranchId?: string
    }) => {
      const instituteId = requireActiveInstituteId()
      const body: BranchLifecycleReplacementInput = replacementBranchId
        ? { replacement_branch_id: replacementBranchId }
        : {}
      return deactivateBranch(instituteId, branchId, body)
    },
    onSuccess: (branch) => {
      void refreshBranchRelatedQueries(
        queryClient,
        branch.institute_id,
        branch
      )
    },
  })
}

export function useActivateBranch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (branchId: string) => {
      const instituteId = requireActiveInstituteId()
      return activateBranch(instituteId, branchId)
    },
    onSuccess: (branch) => {
      void refreshBranchRelatedQueries(
        queryClient,
        branch.institute_id,
        branch
      )
    },
  })
}

export function useArchiveBranch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      branchId,
      replacementBranchId,
    }: {
      branchId: string
      replacementBranchId?: string
    }) => {
      const instituteId = requireActiveInstituteId()
      const body: BranchLifecycleReplacementInput = replacementBranchId
        ? { replacement_branch_id: replacementBranchId }
        : {}
      return archiveBranch(instituteId, branchId, body)
    },
    onSuccess: (branch) => {
      void refreshBranchRelatedQueries(
        queryClient,
        branch.institute_id,
        branch
      )
    },
  })
}

export function useSetDefaultBranch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (branchId: string) => {
      const instituteId = requireActiveInstituteId()
      return setDefaultBranch(instituteId, branchId)
    },
    onSuccess: (branch) => {
      void refreshBranchRelatedQueries(
        queryClient,
        branch.institute_id,
        branch
      )
    },
  })
}
