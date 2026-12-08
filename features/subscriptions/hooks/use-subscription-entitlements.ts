"use client"

import { getSubscriptionEntitlements } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useSubscriptionEntitlements() {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.entitlements,
    queryFn: getSubscriptionEntitlements,
  })
}
