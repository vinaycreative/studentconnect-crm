"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import type { CommunicationSettings } from "../channel-settings.types"
import { communicationQueryKeys } from "../keys"
import {
  getStudentCommunicationConsent,
  recordStudentCommunicationConsent,
  updateInstituteCommunicationPolicies,
} from "../policies-consent.api"
import type {
  RecordStudentConsentPayload,
  StudentConsentQuery,
  StudentConsentResponse,
  UpdateInstitutePoliciesPayload,
} from "../policies-consent.types"

export function useUpdateInstitutePolicies() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: UpdateInstitutePoliciesPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return updateInstituteCommunicationPolicies(instituteId, payload)
    },
    onSuccess: async (updated) => {
      if (!instituteId) {
        return
      }
      queryClient.setQueryData<CommunicationSettings>(
        communicationQueryKeys.settings(instituteId),
        updated
      )
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.events(instituteId),
        }),
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.reminders(instituteId),
        }),
      ])
    },
    onError: async () => {
      if (!instituteId) {
        return
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.settings(instituteId),
        }),
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.events(instituteId),
        }),
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.reminders(instituteId),
        }),
      ])
    },
    retry: false,
  })
}

export function useStudentCommunicationConsent(
  studentId: string | null | undefined,
  query: StudentConsentQuery,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && studentId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.studentConsent(
      instituteId,
      studentId,
      query.channel,
      query.category
    ),
    queryFn: ({ signal }) => {
      if (!instituteId || !studentId) {
        return Promise.reject(
          new HttpError("Active institute and student are required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getStudentCommunicationConsent(instituteId, studentId, query, {
        signal,
      })
    },
    enabled,
    staleTime: 0,
    retry: 1,
  })
}

export function useRecordStudentConsent(studentId: string) {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: RecordStudentConsentPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return recordStudentCommunicationConsent(instituteId, studentId, payload)
    },
    onSuccess: (updated) => {
      if (!instituteId) {
        return
      }
      queryClient.setQueryData<StudentConsentResponse>(
        communicationQueryKeys.studentConsent(
          instituteId,
          studentId,
          updated.channel,
          updated.category
        ),
        updated
      )
    },
    retry: false,
  })
}
