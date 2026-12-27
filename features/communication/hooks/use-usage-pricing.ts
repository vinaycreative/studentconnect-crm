"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  getCommunicationPrice,
  getCommunicationUsage,
} from "../usage-pricing.api"
import type {
  GetChannelPriceParams,
  ListUsageParams,
} from "../usage-pricing.types"

export function useCommunicationUsage(
  params?: ListUsageParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.usageList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationUsage(instituteId, params, { signal })
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useCommunicationPrice(
  params: GetChannelPriceParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.priceLookup(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getCommunicationPrice(instituteId, params, { signal })
    },
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}
