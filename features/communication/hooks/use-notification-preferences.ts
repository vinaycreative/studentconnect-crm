"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  getMemberNotificationPreferences,
  updateMemberNotificationPreferences,
} from "../preferences.api"
import type {
  MemberNotificationPreferences,
  UpdateMemberNotificationPreferencesPayload,
} from "../preferences.types"

export function useMemberNotificationPreferences() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled = Boolean(instituteId) && isReady && !isSwitching

  return useQuery({
    queryKey: communicationQueryKeys.preferences(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getMemberNotificationPreferences(instituteId, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useUpdateMemberNotificationPreferences() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: UpdateMemberNotificationPreferencesPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return updateMemberNotificationPreferences(instituteId, payload)
    },
    onSuccess: (updated) => {
      if (!instituteId) {
        return
      }
      queryClient.setQueryData<MemberNotificationPreferences>(
        communicationQueryKeys.preferences(instituteId),
        updated
      )
    },
    retry: false,
  })
}
