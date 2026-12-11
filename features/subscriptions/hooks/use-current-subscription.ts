"use client"

import { getCurrentSubscription } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useCurrentSubscription(options?: { enabled?: boolean }) {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.current,
    queryFn: ({ signal }) => getCurrentSubscription({ signal }),
    enabled: options?.enabled,
    ownerOnly: true,
  })
}
