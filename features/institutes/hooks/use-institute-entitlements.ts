"use client"

import { useCallback, useMemo } from "react"

import {
  selectEntitlement,
  selectIsFeatureEnabled,
  selectSubscriptionStatusViewModel,
  useCurrentSubscription,
  useSubscriptionEntitlements,
} from "@/features/subscriptions"

/**
 * Resolves effective subscription entitlements and trial/plan status
 * for the currently active institute using the existing subscription layer.
 */
export function useInstituteEntitlements() {
  const entitlementsQuery = useSubscriptionEntitlements()
  const currentSubscriptionQuery = useCurrentSubscription()

  const entitlements = useMemo(
    () =>
      entitlementsQuery.data?.entitlements ??
      currentSubscriptionQuery.data?.entitlements ??
      [],
    [currentSubscriptionQuery.data?.entitlements, entitlementsQuery.data?.entitlements]
  )

  const subscriptionStatus = selectSubscriptionStatusViewModel(
    currentSubscriptionQuery.data
  )

  const getEntitlement = useCallback(
    (featureKey: string) => selectEntitlement(entitlements, featureKey),
    [entitlements]
  )

  const isFeatureEnabled = useCallback(
    (featureKey: string) => selectIsFeatureEnabled(entitlements, featureKey),
    [entitlements]
  )

  return {
    entitlements,
    subscriptionStatus,
    isLoading:
      entitlementsQuery.isPending && currentSubscriptionQuery.isPending,
    isError: entitlementsQuery.isError && currentSubscriptionQuery.isError,
    getEntitlement,
    isFeatureEnabled,
  }
}
