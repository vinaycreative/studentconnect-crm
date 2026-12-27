"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  getCommunicationCreditBalance,
  getCommunicationCreditLedger,
  listCommunicationCreditPurchases,
} from "../credits.api"
import type {
  ListCreditLedgerParams,
  ListCreditPurchasesParams,
} from "../credits.types"
import { communicationQueryKeys } from "../keys"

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
