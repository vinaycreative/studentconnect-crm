"use client"

import { useCallback } from "react"
import { useQueryClient, type QueryClient } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"

import { subscriptionQueryKeys } from "../keys"

export function invalidateInstituteUsageQueries(
  queryClient: QueryClient,
  accountId: string | null,
  instituteId: string
) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: subscriptionQueryKeys.instituteEntitlements(accountId, instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: subscriptionQueryKeys.instituteUsage(accountId, instituteId),
    }),
  ])
}

/**
 * Returns a callback that invalidates the active institute's authoritative
 * entitlement snapshot and usage queries after resource-changing mutations.
 */
export function useInvalidateInstituteUsage() {
  const queryClient = useQueryClient()
  const { account } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)

  return useCallback(async (targetInstituteId?: string | null) => {
    const accountId = account?.id ?? null
    const instituteId = targetInstituteId ?? activeInstituteId
    if (!instituteId) {
      return
    }
    await invalidateInstituteUsageQueries(queryClient, accountId, instituteId)
  }, [account?.id, activeInstituteId, queryClient])
}
