"use client"

import { useAuthorization } from "@/features/institutes/hooks/use-authorization"

import { getInstituteUsage } from "../api"
import { subscriptionQueryKeys } from "../keys"
import { useAuthenticatedSubscriptionQuery } from "./use-subscription-query"

export const INSTITUTE_USAGE_READ_PERMISSIONS = [
  "institute.read",
  "institute.update",
  "branches.manage",
  "members.manage",
  "employees.manage",
  "roles.manage",
] as const

export function useInstituteUsage(options?: { enabled?: boolean }) {
  const { isReady, hasAnyPermission } = useAuthorization()
  const canReadInstituteUsage =
    isReady && hasAnyPermission(INSTITUTE_USAGE_READ_PERMISSIONS)

  return useAuthenticatedSubscriptionQuery({
    getKey: subscriptionQueryKeys.instituteUsage,
    queryFn: ({ instituteId, signal }) =>
      getInstituteUsage(instituteId, { signal }),
    enabled: canReadInstituteUsage && (options?.enabled ?? true),
    ownerOnly: false,
  })
}
