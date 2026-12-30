"use client"

import { useCallback } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"

import { subscriptionQueryKeys } from "../keys"

/**
 * Returns a callback that invalidates the active institute's authoritative
 * entitlement snapshot and usage queries after resource-changing mutations.
 */
export function useInvalidateInstituteUsage() {
  const queryClient = useQueryClient()
  const { account } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)

  return useCallback(async () => {
    const accountId = account?.id ?? null
    if (!activeInstituteId) {
      return
    }
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: subscriptionQueryKeys.instituteEntitlements(
          accountId,
          activeInstituteId
        ),
      }),
      queryClient.invalidateQueries({
        queryKey: subscriptionQueryKeys.instituteUsage(
          accountId,
          activeInstituteId
        ),
      }),
    ])
  }, [account?.id, activeInstituteId, queryClient])
}
