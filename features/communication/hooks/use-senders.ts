"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  activateSenderIdentity,
  createSenderIdentity,
  disableSenderIdentity,
  listAvailableSenders,
  listInstituteSenders,
  listSenderDefaults,
  setDefaultSenderIdentity,
  simulateSenderVerification,
  updateSenderIdentity,
} from "../senders.api"
import type {
  CreateSenderIdentityPayload,
  ListSendersParams,
  SelectDefaultSenderPayload,
  SimulatedSenderVerificationPayload,
  UpdateSenderIdentityPayload,
} from "../senders.types"

export function useAvailableSenders(
  params?: ListSendersParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.availableSenders(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listAvailableSenders(instituteId, params, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useInstituteSenders(
  params?: ListSendersParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.instituteSenders(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listInstituteSenders(instituteId, params, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useSenderDefaults(options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.senderDefaults(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listSenderDefaults(instituteId, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

async function invalidateSenderQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null
) {
  if (!instituteId) {
    return
  }
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.senders(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.entitlements(instituteId),
    }),
  ])
}

export function useCreateSenderIdentity() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateSenderIdentityPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return createSenderIdentity(instituteId, payload)
    },
    onSuccess: () => invalidateSenderQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useUpdateSenderIdentity() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      senderId,
      payload,
    }: {
      senderId: string
      payload: UpdateSenderIdentityPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return updateSenderIdentity(instituteId, senderId, payload)
    },
    onSuccess: () => invalidateSenderQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useSimulateSenderVerification() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      senderId,
      payload,
    }: {
      senderId: string
      payload: SimulatedSenderVerificationPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return simulateSenderVerification(instituteId, senderId, payload)
    },
    onSuccess: () => invalidateSenderQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useActivateSenderIdentity() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      senderId,
      expectedVersion,
    }: {
      senderId: string
      expectedVersion?: number
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return activateSenderIdentity(instituteId, senderId, expectedVersion)
    },
    onSuccess: () => invalidateSenderQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useDisableSenderIdentity() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      senderId,
      expectedVersion,
    }: {
      senderId: string
      expectedVersion?: number
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return disableSenderIdentity(instituteId, senderId, expectedVersion)
    },
    onSuccess: () => invalidateSenderQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useSetDefaultSenderIdentity() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SelectDefaultSenderPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return setDefaultSenderIdentity(instituteId, payload)
    },
    onSuccess: () => invalidateSenderQueries(queryClient, instituteId),
    retry: false,
  })
}
