"use client"

import { getInstituteEntitlements } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export function useInstituteEntitlementSnapshot(options?: {
  enabled?: boolean
}) {
  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.instituteEntitlements,
    queryFn: ({ instituteId, signal }) =>
      getInstituteEntitlements(instituteId, { signal }),
    enabled: options?.enabled,
    ownerOnly: false,
  })
}
