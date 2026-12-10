"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  archiveSubject,
  createSubject,
  deactivateSubject,
  reactivateSubject,
  updateSubject,
} from "../api"
import { subjectQueryKeys } from "../keys"
import type {
  AcademicSubject,
  CreateSubjectInput,
  UpdateSubjectInput,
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

export async function refreshSubjectQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: { updatedSubject?: AcademicSubject }
): Promise<void> {
  if (options?.updatedSubject) {
    queryClient.setQueryData(
      subjectQueryKeys.detail(instituteId, options.updatedSubject.id),
      options.updatedSubject
    )
  }

  await queryClient.invalidateQueries({
    queryKey: subjectQueryKeys.root(instituteId),
  })
}

export function useCreateSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateSubjectInput) => {
      const instituteId = requireActiveInstituteId()
      return createSubject(instituteId, input)
    },
    onSuccess: (subject) =>
      refreshSubjectQueries(queryClient, subject.institute_id, {
        updatedSubject: subject,
      }),
  })
}

export function useUpdateSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      subjectId,
      input,
    }: {
      subjectId: string
      input: UpdateSubjectInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateSubject(instituteId, subjectId, input)
    },
    onSuccess: (subject) =>
      refreshSubjectQueries(queryClient, subject.institute_id, {
        updatedSubject: subject,
      }),
  })
}

export function useDeactivateSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subjectId: string) => {
      const instituteId = requireActiveInstituteId()
      return deactivateSubject(instituteId, subjectId)
    },
    onSuccess: (subject) =>
      refreshSubjectQueries(queryClient, subject.institute_id, {
        updatedSubject: subject,
      }),
  })
}

export function useReactivateSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subjectId: string) => {
      const instituteId = requireActiveInstituteId()
      return reactivateSubject(instituteId, subjectId)
    },
    onSuccess: (subject) =>
      refreshSubjectQueries(queryClient, subject.institute_id, {
        updatedSubject: subject,
      }),
  })
}

export function useArchiveSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subjectId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveSubject(instituteId, subjectId)
    },
    onSuccess: (subject) =>
      refreshSubjectQueries(queryClient, subject.institute_id, {
        updatedSubject: subject,
      }),
  })
}
