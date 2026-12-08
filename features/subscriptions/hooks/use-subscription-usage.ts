"use client"

import { getSubscriptionUsage } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useSubscriptionUsage() {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.usage,
    queryFn: getSubscriptionUsage,
  })
}
