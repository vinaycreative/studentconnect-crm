"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  activateAcademicSession,
  archiveAcademicSession,
  completeAcademicSession,
  createAcademicSession,
  updateAcademicSession,
} from "../api"
import { academicSessionQueryKeys } from "../keys"
import type {
  AcademicSession,
  CreateAcademicSessionInput,
  UpdateAcademicSessionInput,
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

export async function refreshAcademicSessionQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: { updatedSession?: AcademicSession }
): Promise<void> {
  if (options?.updatedSession) {
    queryClient.setQueryData(
      academicSessionQueryKeys.detail(instituteId, options.updatedSession.id),
      options.updatedSession
    )
  }

  await queryClient.invalidateQueries({
    queryKey: academicSessionQueryKeys.root(instituteId),
  })
}

export function useCreateAcademicSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateAcademicSessionInput) => {
      const instituteId = requireActiveInstituteId()
      return createAcademicSession(instituteId, input)
    },
    onSuccess: (session) =>
      refreshAcademicSessionQueries(queryClient, session.institute_id, {
        updatedSession: session,
      }),
  })
}

export function useUpdateAcademicSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      sessionId,
      input,
    }: {
      sessionId: string
      input: UpdateAcademicSessionInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateAcademicSession(instituteId, sessionId, input)
    },
    onSuccess: (session) =>
      refreshAcademicSessionQueries(queryClient, session.institute_id, {
        updatedSession: session,
      }),
  })
}

export function useActivateAcademicSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => {
      const instituteId = requireActiveInstituteId()
      return activateAcademicSession(instituteId, sessionId)
    },
    onSuccess: (session) =>
      refreshAcademicSessionQueries(queryClient, session.institute_id, {
        updatedSession: session,
      }),
  })
}

export function useCompleteAcademicSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => {
      const instituteId = requireActiveInstituteId()
      return completeAcademicSession(instituteId, sessionId)
    },
    onSuccess: (session) =>
      refreshAcademicSessionQueries(queryClient, session.institute_id, {
        updatedSession: session,
      }),
  })
}

export function useArchiveAcademicSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveAcademicSession(instituteId, sessionId)
    },
    onSuccess: (session) =>
      refreshAcademicSessionQueries(queryClient, session.institute_id, {
        updatedSession: session,
      }),
  })
}
