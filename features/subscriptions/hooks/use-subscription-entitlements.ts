"use client"

import { getSubscriptionEntitlements } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useSubscriptionEntitlements(options?: { enabled?: boolean }) {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.entitlements,
    queryFn: ({ signal }) => getSubscriptionEntitlements({ signal }),
    enabled: options?.enabled,
    ownerOnly: true,
  })
}
