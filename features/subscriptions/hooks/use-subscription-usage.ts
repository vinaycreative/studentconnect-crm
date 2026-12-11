"use client"

import { getSubscriptionUsage } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useSubscriptionUsage(options?: { enabled?: boolean }) {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.usage,
    queryFn: ({ signal }) => getSubscriptionUsage({ signal }),
    enabled: options?.enabled,
    ownerOnly: true,
  })
}
