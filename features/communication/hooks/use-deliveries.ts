"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  cancelDelivery,
  getDeliveryDetail,
  listDeliveries,
  listDeliveryAttempts,
  listDeliveryEvents,
  reconcileDelivery,
  retryDelivery,
} from "../deliveries.api"
import type {
  CancelDeliveryPayload,
  ListDeliveriesParams,
  ReconcileDeliveryPayload,
} from "../deliveries.types"
import { communicationQueryKeys } from "../keys"

export function useDeliveriesList(
  params?: ListDeliveriesParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.deliveriesList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listDeliveries(instituteId, params, { signal })
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    retry: 1,
  })
}

export function useDeliveryDetail(
  deliveryId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && deliveryId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.deliveryDetail(instituteId, deliveryId),
    queryFn: ({ signal }) => {
      if (!instituteId || !deliveryId) {
        throw new HttpError("Active institute and delivery ID are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getDeliveryDetail(instituteId, deliveryId, { signal })
    },
    enabled,
    staleTime: 10_000,
    retry: 1,
  })
}

export function useDeliveryAttempts(
  deliveryId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && deliveryId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.deliveryAttempts(instituteId, deliveryId),
    queryFn: ({ signal }) => {
      if (!instituteId || !deliveryId) {
        throw new HttpError("Active institute and delivery ID are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listDeliveryAttempts(instituteId, deliveryId, { signal })
    },
    enabled,
    staleTime: 10_000,
    retry: 1,
  })
}

export function useDeliveryEvents(
  deliveryId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && deliveryId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.deliveryEvents(instituteId, deliveryId),
    queryFn: ({ signal }) => {
      if (!instituteId || !deliveryId) {
        throw new HttpError("Active institute and delivery ID are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listDeliveryEvents(instituteId, deliveryId, { signal })
    },
    enabled,
    staleTime: 10_000,
    retry: 1,
  })
}

async function invalidateDeliveryQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null,
  deliveryId: string
) {
  if (!instituteId) return
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.deliveries(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.deliveryDetail(instituteId, deliveryId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.deliveryAttempts(instituteId, deliveryId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.deliveryEvents(instituteId, deliveryId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.requests(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.usage(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.credits(instituteId),
    }),
  ])
}

export function useRetryDelivery() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (deliveryId: string) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return retryDelivery(instituteId, deliveryId)
    },
    onSuccess: async (_data, deliveryId) => {
      await invalidateDeliveryQueries(queryClient, instituteId, deliveryId)
    },
    onError: async (_err, deliveryId) => {
      await invalidateDeliveryQueries(queryClient, instituteId, deliveryId)
    },
    retry: false,
  })
}

export function useReconcileDelivery() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      deliveryId,
      payload,
    }: {
      deliveryId: string
      payload: ReconcileDeliveryPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return reconcileDelivery(instituteId, deliveryId, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateDeliveryQueries(queryClient, instituteId, vars.deliveryId)
    },
    onError: async (_err, vars) => {
      await invalidateDeliveryQueries(queryClient, instituteId, vars.deliveryId)
    },
    retry: false,
  })
}

export function useCancelDelivery() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      deliveryId,
      payload,
    }: {
      deliveryId: string
      payload?: CancelDeliveryPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return cancelDelivery(instituteId, deliveryId, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateDeliveryQueries(queryClient, instituteId, vars.deliveryId)
    },
    onError: async (_err, vars) => {
      await invalidateDeliveryQueries(queryClient, instituteId, vars.deliveryId)
    },
    retry: false,
  })
}
