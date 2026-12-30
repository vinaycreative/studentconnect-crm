"use client"

import { useCallback, useMemo } from "react"

import type { AccessMode } from "@/features/subscriptions"
import {
  selectEntitlement,
  selectInstituteUsageMetric,
  selectIsFeatureEnabled,
  useInstituteEntitlementSnapshot,
} from "@/features/subscriptions"

import { useInstitute } from "./use-institute"

/**
 * Resolves the active institute's effective entitlement snapshot via
 * `GET /institutes/:instituteId/entitlements` (never using the logged-in
 * member's personal `/subscriptions/*` records).
 */
export function useInstituteEntitlements() {
  const { activeInstitute, instituteId } = useInstitute()
  const snapshotQuery = useInstituteEntitlementSnapshot()

  const snapshot = useMemo(() => {
    const data = snapshotQuery.data
    if (!data || !instituteId || data.institute_id !== instituteId) {
      return null
    }
    return data
  }, [instituteId, snapshotQuery.data])

  const entitlements = useMemo(
    () => snapshot?.entitlements ?? [],
    [snapshot?.entitlements]
  )

  const usage = useMemo(() => snapshot?.usage ?? [], [snapshot?.usage])

  const accessMode: AccessMode | null = snapshot?.access_mode ?? null

  const businessOperationsEnabled = Boolean(
    snapshot &&
      snapshot.access_mode === "full" &&
      snapshot.business_operations_enabled
  )

  const subscriptionStatus =
    snapshot?.subscription_status ??
    activeInstitute?.workspace_state.subscription_status ??
    null

  const getEntitlement = useCallback(
    (featureKey: string) => selectEntitlement(entitlements, featureKey),
    [entitlements]
  )

  const isFeatureEnabled = useCallback(
    (featureKey: string) => selectIsFeatureEnabled(entitlements, featureKey),
    [entitlements]
  )

  const getUsageMetric = useCallback(
    (featureKey: string) =>
      selectInstituteUsageMetric(snapshot, instituteId, featureKey),
    [instituteId, snapshot]
  )

  return {
    snapshot,
    entitlements,
    usage,
    subscription: snapshot?.subscription ?? null,
    subscriptionStatus,
    accessMode,
    isEffective: snapshot?.is_effective ?? false,
    businessOperationsEnabled,
    hasResolved: Boolean(snapshot) && snapshotQuery.isSuccess,
    isLoading: snapshotQuery.isPending,
    isError: snapshotQuery.isError,
    error: snapshotQuery.error ?? null,
    refetch: snapshotQuery.refetch,
    getEntitlement,
    isFeatureEnabled,
    getUsageMetric,
  }
}
