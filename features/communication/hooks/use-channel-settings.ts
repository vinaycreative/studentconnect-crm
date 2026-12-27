"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  getCommunicationEntitlements,
  getCommunicationSettings,
  getSupportedCommunicationProviders,
  updateCommunicationChannelSettings,
} from "../channel-settings.api"
import type {
  CommunicationSettings,
  UpdateCommunicationChannelsPayload,
} from "../channel-settings.types"
import { communicationQueryKeys } from "../keys"

export function useCommunicationSettings(options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.settings(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getCommunicationSettings(instituteId, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useUpdateCommunicationChannelSettings() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: UpdateCommunicationChannelsPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return updateCommunicationChannelSettings(instituteId, payload)
    },
    onSuccess: async (updated) => {
      if (!instituteId) {
        return
      }
      queryClient.setQueryData<CommunicationSettings>(
        communicationQueryKeys.settings(instituteId),
        updated
      )
      // Channel toggles change backend provider_account.reason (CHANNEL_DISABLED).
      await queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.entitlements(instituteId),
      })
    },
    retry: false,
  })
}

export function useCommunicationEntitlements(options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.entitlements(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getCommunicationEntitlements(instituteId, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useSupportedCommunicationProviders(options?: {
  enabled?: boolean
}) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.supportedProviders(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getSupportedCommunicationProviders(instituteId, { signal })
    },
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}
