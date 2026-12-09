"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { employeeQueryKeys } from "@/features/employees/keys"
import { useInstituteStore } from "@/features/institutes/store"
import { memberQueryKeys } from "@/features/members/keys"
import { subscriptionQueryKeys } from "@/features/subscriptions"
import { HttpError } from "@/lib/http"

import {
  archiveProfessor,
  createProfessor,
  deactivateProfessor,
  reactivateProfessor,
  updateProfessor,
} from "../api"
import { professorQueryKeys } from "../keys"
import type {
  CreateProfessorInput,
  InstituteProfessorDetail,
  UpdateProfessorInput,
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

export async function refreshProfessorRelatedQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: {
    updatedProfessor?: InstituteProfessorDetail
    refreshSubscriptions?: boolean
  },
): Promise<void> {
  if (options?.updatedProfessor) {
    queryClient.setQueryData(
      professorQueryKeys.detail(instituteId, options.updatedProfessor.id),
      options.updatedProfessor,
    )
  }

  const invalidations: Array<Promise<void>> = [
    queryClient.invalidateQueries({
      queryKey: professorQueryKeys.root(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: employeeQueryKeys.root(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: memberQueryKeys.root(instituteId),
    }),
  ]

  if (options?.refreshSubscriptions ?? true) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: subscriptionQueryKeys.all,
      }),
    )
  }

  await Promise.all(invalidations)
}

export function useCreateProfessor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateProfessorInput) => {
      const instituteId = requireActiveInstituteId()
      return createProfessor(instituteId, input)
    },
    onSuccess: (professor) =>
      refreshProfessorRelatedQueries(queryClient, professor.institute_id, {
        updatedProfessor: professor,
        refreshSubscriptions: true,
      }),
  })
}

export function useUpdateProfessor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      professorId,
      input,
    }: {
      professorId: string
      input: UpdateProfessorInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateProfessor(instituteId, professorId, input)
    },
    onSuccess: (professor) =>
      refreshProfessorRelatedQueries(queryClient, professor.institute_id, {
        updatedProfessor: professor,
        refreshSubscriptions: false,
      }),
  })
}

export function useDeactivateProfessor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (professorId: string) => {
      const instituteId = requireActiveInstituteId()
      return deactivateProfessor(instituteId, professorId)
    },
    onSuccess: (professor) =>
      refreshProfessorRelatedQueries(queryClient, professor.institute_id, {
        updatedProfessor: professor,
        refreshSubscriptions: true,
      }),
  })
}

export function useReactivateProfessor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (professorId: string) => {
      const instituteId = requireActiveInstituteId()
      return reactivateProfessor(instituteId, professorId)
    },
    onSuccess: (professor) =>
      refreshProfessorRelatedQueries(queryClient, professor.institute_id, {
        updatedProfessor: professor,
        refreshSubscriptions: true,
      }),
  })
}

export function useArchiveProfessor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (professorId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveProfessor(instituteId, professorId)
    },
    onSuccess: (professor) =>
      refreshProfessorRelatedQueries(queryClient, professor.institute_id, {
        updatedProfessor: professor,
        refreshSubscriptions: true,
      }),
  })
}
