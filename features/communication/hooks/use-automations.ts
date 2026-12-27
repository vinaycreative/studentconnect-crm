"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  getCommunicationEvents,
  getCommunicationReminders,
  patchCommunicationEvents,
  putCommunicationReminders,
} from "../automations.api"
import type {
  EventsPolicyResponse,
  PatchEventsPolicyPayload,
  PutRemindersPolicyPayload,
  RemindersPolicyResponse,
} from "../automations.types"
import { communicationQueryKeys } from "../keys"

export function useCommunicationEvents(options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.events(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationEvents(instituteId, { signal })
    },
    enabled,
    staleTime: 30_000,
    retry: 1,
  })
}

export function useCommunicationReminders(options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.reminders(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationReminders(instituteId, { signal })
    },
    enabled,
    staleTime: 30_000,
    retry: 1,
  })
}

async function invalidatePolicyQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null
) {
  if (!instituteId) return
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.events(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.reminders(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.settings(instituteId),
    }),
  ])
}

export function usePatchCommunicationEvents() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: PatchEventsPolicyPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return patchCommunicationEvents(instituteId, payload)
    },
    onSuccess: async (updated) => {
      if (instituteId) {
        queryClient.setQueryData<EventsPolicyResponse>(
          communicationQueryKeys.events(instituteId),
          updated
        )
      }
      await invalidatePolicyQueries(queryClient, instituteId)
    },
    onError: async () => {
      await invalidatePolicyQueries(queryClient, instituteId)
    },
    retry: false,
  })
}

export function usePutCommunicationReminders() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: PutRemindersPolicyPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return putCommunicationReminders(instituteId, payload)
    },
    onSuccess: async (updated) => {
      if (instituteId) {
        queryClient.setQueryData<RemindersPolicyResponse>(
          communicationQueryKeys.reminders(instituteId),
          updated
        )
      }
      await invalidatePolicyQueries(queryClient, instituteId)
    },
    onError: async () => {
      await invalidatePolicyQueries(queryClient, instituteId)
    },
    retry: false,
  })
}
