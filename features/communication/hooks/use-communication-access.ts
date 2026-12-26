"use client"

import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"

import type { CommunicationRouteMeta } from "../communication.types"

/**
 * Evaluates communication route access while keeping permission checks
 * strictly separate from institute subscription/entitlement availability.
 *
 * Self-scoped routes (`requireSubscription: false` and no `anyPermissions`)
 * only require an active institute membership.
 */
export function useCommunicationAccess(route: CommunicationRouteMeta) {
  const authorization = useAuthorization()
  const entitlements = useInstituteEntitlements()

  const requiresPermissions = Boolean(
    route.anyPermissions && route.anyPermissions.length > 0
  )

  const hasPermissionAccess = requiresPermissions
    ? authorization.isReady &&
      authorization.canAccess({ anyPermissions: route.anyPermissions })
    : authorization.isReady

  const isSubscriptionRestricted =
    route.requireSubscription &&
    entitlements.hasResolved &&
    !entitlements.businessOperationsEnabled

  return {
    authorization,
    entitlements,
    requiresPermissions,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading:
      authorization.isLoading ||
      (route.requireSubscription && entitlements.isLoading),
    isError: authorization.isError,
    error: authorization.error,
    refetchAuthorization: authorization.refetch,
  }
}
