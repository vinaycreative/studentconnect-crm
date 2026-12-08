"use client"

import { getCurrentSubscription } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useCurrentSubscription() {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.current,
    queryFn: getCurrentSubscription,
  })
}
