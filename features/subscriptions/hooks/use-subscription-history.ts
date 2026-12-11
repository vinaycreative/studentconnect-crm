"use client"

import { getSubscriptionHistory } from "../api"
import { subscriptionQueryKeys } from "../keys"
import type { SubscriptionHistoryFilters } from "../types"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useSubscriptionHistory(
  filters?: SubscriptionHistoryFilters,
  options?: { enabled?: boolean }
) {
  return useAuthenticatedSubscriptionQuery({
    getKey: (accountId, instituteId) =>
      subscriptionQueryKeys.history(accountId, instituteId, filters),
    queryFn: ({ signal }) => getSubscriptionHistory(filters, { signal }),
    enabled: options?.enabled,
    ownerOnly: true,
  })
}
