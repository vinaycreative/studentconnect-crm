"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"
import { useInvalidateInstituteUsage } from "@/features/subscriptions"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { studentQueryKeys } from "../keys"
import {
  activateStudentPortalAccess,
  getStudentPortalAccess,
  issueStudentPasswordRecovery,
  regenerateStudentActivation,
  updateStudentPortalRestriction,
} from "../portal-access"

const retry = (count: number, error: unknown) =>
  isRequestCanceledError(error)
    ? false
    : error instanceof HttpError && [400, 401, 403, 404, 409].includes(error.status ?? 0)
      ? false
      : count < 1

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

export function useStudentPortalAccess(studentId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: studentQueryKeys.portalAccess(instituteId, studentId),
    queryFn: ({ signal }) =>
      instituteId && studentId
        ? getStudentPortalAccess(instituteId, studentId, { signal })
        : Promise.reject(
            new HttpError("Student UUID is required.", { code: "VALIDATION_ERROR" })
          ),
    enabled: Boolean(instituteId && studentId) && isReady && !isSwitching && enabled,
    retry,
  })
}

export function useActivateStudentPortal() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (studentId: string) =>
      activateStudentPortalAccess(requireActiveInstituteId(), studentId),
    onSuccess: (_data, studentId) => {
      const instituteId = useInstituteStore.getState().activeInstituteId
      if (!instituteId) return
      void client.invalidateQueries({ queryKey: studentQueryKeys.root(instituteId) })
      void client.invalidateQueries({
        queryKey: studentQueryKeys.portalAccess(instituteId, studentId),
      })
    },
  })
}

export function useRegenerateStudentActivation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (studentId: string) =>
      regenerateStudentActivation(requireActiveInstituteId(), studentId),
    onSuccess: (_data, studentId) => {
      const instituteId = useInstituteStore.getState().activeInstituteId
      if (!instituteId) return
      void client.invalidateQueries({
        queryKey: studentQueryKeys.portalAccess(instituteId, studentId),
      })
    },
  })
}

export function useUpdateStudentPortalRestriction() {
  const client = useQueryClient()
  const invalidateUsage = useInvalidateInstituteUsage()

  return useMutation({
    mutationFn: ({
      studentId,
      restricted,
    }: {
      studentId: string
      restricted: boolean
    }) =>
      updateStudentPortalRestriction(requireActiveInstituteId(), studentId, restricted),
    onSuccess: async (_data, { studentId }) => {
      const instituteId = useInstituteStore.getState().activeInstituteId
      if (!instituteId) return
      void client.invalidateQueries({ queryKey: studentQueryKeys.root(instituteId) })
      void client.invalidateQueries({
        queryKey: studentQueryKeys.portalAccess(instituteId, studentId),
      })
      await invalidateUsage(instituteId)
    },
  })
}

export function useIssueStudentPasswordRecovery() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (studentId: string) =>
      issueStudentPasswordRecovery(requireActiveInstituteId(), studentId),
    onSuccess: (_data, studentId) => {
      const instituteId = useInstituteStore.getState().activeInstituteId
      if (!instituteId) return
      void client.invalidateQueries({
        queryKey: studentQueryKeys.portalAccess(instituteId, studentId),
      })
    },
  })
}
