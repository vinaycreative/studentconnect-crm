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
  createCommunicationCreditPurchase,
  getCommunicationCreditBalance,
  getCommunicationCreditLedger,
  getCommunicationCreditPurchase,
  listCommunicationCreditPurchases,
  reconcileCommunicationCreditPurchase,
  verifyCommunicationCreditPurchase,
} from "../credits.api"
import type {
  CreateCreditPurchasePayload,
  ListCreditLedgerParams,
  ListCreditPurchasesParams,
  VerifyCreditPurchasePayload,
} from "../credits.types"
import { communicationQueryKeys } from "../keys"

async function invalidateCreditFinancialQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null,
  purchaseId?: string | null
) {
  if (!instituteId) return
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.credits(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.usage(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.entitlements(instituteId),
    }),
  ]
  if (purchaseId) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.creditsPurchaseDetail(
          instituteId,
          purchaseId
        ),
      })
    )
  }
  await Promise.all(tasks)
}

export function useCommunicationCreditBalance(options?: {
  enabled?: boolean
}) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.creditsBalance(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationCreditBalance(instituteId, { signal })
    },
    enabled,
    staleTime: 30_000,
    retry: 1,
  })
}

export function useCommunicationCreditLedger(
  params?: ListCreditLedgerParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.creditsLedger(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationCreditLedger(instituteId, params, { signal })
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  })
}

export function useCommunicationCreditPurchases(
  params?: ListCreditPurchasesParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.creditsPurchases(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listCommunicationCreditPurchases(instituteId, params, { signal })
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  })
}

export function useCommunicationCreditPurchaseDetail(
  purchaseId: string | null | undefined,
  options?: { enabled?: boolean; refetchInterval?: number | false }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && purchaseId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.creditsPurchaseDetail(
      instituteId,
      purchaseId
    ),
    queryFn: ({ signal }) => {
      if (!instituteId || !purchaseId) {
        throw new HttpError("Active institute and purchase ID are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationCreditPurchase(instituteId, purchaseId, { signal })
    },
    enabled,
    refetchInterval: options?.refetchInterval ?? false,
    staleTime: 10_000,
    retry: 1,
  })
}

export function useCreateCommunicationCreditPurchase() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateCreditPurchasePayload
      idempotencyKey: string
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return createCommunicationCreditPurchase(
        instituteId,
        payload,
        idempotencyKey
      )
    },
    onSuccess: async (result) => {
      await invalidateCreditFinancialQueries(queryClient, instituteId, result.id)
    },
    retry: false,
  })
}

export function useVerifyCommunicationCreditPurchase() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      purchaseId,
      payload,
    }: {
      purchaseId: string
      payload: VerifyCreditPurchasePayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return verifyCommunicationCreditPurchase(instituteId, purchaseId, payload)
    },
    onSuccess: async (_result, vars) => {
      await invalidateCreditFinancialQueries(
        queryClient,
        instituteId,
        vars.purchaseId
      )
    },
    onError: async (_err, vars) => {
      await invalidateCreditFinancialQueries(
        queryClient,
        instituteId,
        vars.purchaseId
      )
    },
    retry: false,
  })
}

export function useReconcileCommunicationCreditPurchase() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (purchaseId: string) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return reconcileCommunicationCreditPurchase(instituteId, purchaseId)
    },
    onSuccess: async (_result, purchaseId) => {
      await invalidateCreditFinancialQueries(
        queryClient,
        instituteId,
        purchaseId
      )
    },
    onError: async (_err, purchaseId) => {
      await invalidateCreditFinancialQueries(
        queryClient,
        instituteId,
        purchaseId
      )
    },
    retry: false,
  })
}
