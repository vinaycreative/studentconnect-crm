"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  cancelCommunicationRequest,
  getCommunicationRequest,
  listCommunicationRequests,
  rescheduleCommunicationRequest,
} from "../requests.api"
import type {
  CancelCommunicationRequestPayload,
  ListCommunicationRequestsParams,
  RescheduleCommunicationRequestPayload,
} from "../requests.types"

export function useCommunicationRequestsList(
  params?: ListCommunicationRequestsParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.requestsList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listCommunicationRequests(instituteId, params, { signal })
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    retry: 1,
  })
}

export function useCommunicationRequestDetail(
  requestId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && requestId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.requestDetail(instituteId, requestId),
    queryFn: ({ signal }) => {
      if (!instituteId || !requestId) {
        return Promise.reject(
          new HttpError("Active institute and request ID are required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getCommunicationRequest(instituteId, requestId, { signal })
    },
    enabled,
    staleTime: 10_000,
    retry: 1,
  })
}

async function invalidateRequestLifecycleQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null,
  requestId: string
) {
  if (!instituteId) return
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.requests(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.requestDetail(instituteId, requestId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.usage(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.credits(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.entitlements(instituteId),
    }),
  ])
}

export function useCancelCommunicationRequest() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      requestId,
      payload,
    }: {
      requestId: string
      payload?: CancelCommunicationRequestPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return cancelCommunicationRequest(instituteId, requestId, payload)
    },
    onSuccess: async (_result, variables) => {
      await invalidateRequestLifecycleQueries(
        queryClient,
        instituteId,
        variables.requestId
      )
    },
    onError: async (_error, variables) => {
      // Refresh on conflict/lifecycle changes so stale actions clear promptly.
      await invalidateRequestLifecycleQueries(
        queryClient,
        instituteId,
        variables.requestId
      )
    },
    retry: false,
  })
}

export function useRescheduleCommunicationRequest() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      requestId,
      payload,
    }: {
      requestId: string
      payload: RescheduleCommunicationRequestPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return rescheduleCommunicationRequest(instituteId, requestId, payload)
    },
    onSuccess: async (_result, variables) => {
      await invalidateRequestLifecycleQueries(
        queryClient,
        instituteId,
        variables.requestId
      )
    },
    onError: async (_error, variables) => {
      await invalidateRequestLifecycleQueries(
        queryClient,
        instituteId,
        variables.requestId
      )
    },
    retry: false,
  })
}
