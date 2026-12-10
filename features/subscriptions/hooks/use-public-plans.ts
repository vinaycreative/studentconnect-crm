"use client"

import { useQuery } from "@tanstack/react-query"

import { getPublicPlan, getPublicPlans } from "../api"
import { planQueryKeys } from "../keys"
import type { PublicPlansQuery } from "../types"
import { shouldRetrySubscriptionQuery } from "./use-subscription-query"

export function usePublicPlans(
  filters?: PublicPlansQuery,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: planQueryKeys.list(filters),
    queryFn: ({ signal }) => getPublicPlans(filters, { signal }),
    enabled: options?.enabled ?? true,
    retry: shouldRetrySubscriptionQuery,
  })
}

export function usePublicPlan(
  planCode: string | null | undefined,
  filters?: PublicPlansQuery,
  options?: { enabled?: boolean }
) {
  const trimmedCode = planCode?.trim() ?? ""
  return useQuery({
    queryKey: planQueryKeys.detail(trimmedCode, filters),
    queryFn: ({ signal }) => getPublicPlan(trimmedCode, filters, { signal }),
    enabled: Boolean(trimmedCode) && (options?.enabled ?? true),
    retry: shouldRetrySubscriptionQuery,
  })
}
