import {
  hasAllBranchAccess,
  hasAnyPermission,
  hasPermission,
  isOwner as isInstituteOwner,
} from "@/features/institutes/authorization"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import type { EffectiveEntitlement } from "@/features/subscriptions"

import type { AcademicSession } from "./types"

export const ACADEMIC_ENABLED_FEATURE_KEY = "academic.enabled"

export type AcademicSessionCapabilities = {
  canRead: boolean
  canManage: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isAcademicEntitlementEnabled: boolean
  canCreateSession: boolean
  mutationsBlockedReason: string | null
  canEditSession: (session: AcademicSession) => boolean
  canActivateSession: (session: AcademicSession) => boolean
  canCompleteSession: (session: AcademicSession) => boolean
  canArchiveSession: (session: AcademicSession) => boolean
}

export function resolveAcademicSessionCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  academicEntitlement?: EffectiveEntitlement | null
  hasResolvedEntitlements?: boolean
  businessOperationsEnabled?: boolean
}): AcademicSessionCapabilities {
  const {
    auth,
    institute,
    academicEntitlement,
    hasResolvedEntitlements,
    businessOperationsEnabled,
  } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasAnyPermission(auth, [
    "academic.sessions.read",
    "academic.sessions.manage",
  ])
  const canManage = hasPermission(auth, "academic.sessions.manage")
  const allBranches = hasAllBranchAccess(auth)

  const isInstituteActive = institute ? institute.status === "active" : false
  const isBusinessOperationsEnabled =
    businessOperationsEnabled ??
    Boolean(institute?.workspace_state.business_operations_enabled)

  // Respect `academic.enabled` whenever the entitlement record or resolved
  // owner entitlement catalog is available; non-owners without subscription
  // read access defer entitlement enforcement to the authoritative backend.
  const isAcademicEntitlementEnabled =
    academicEntitlement !== undefined && academicEntitlement !== null
      ? academicEntitlement.is_enabled
      : hasResolvedEntitlements
        ? false
        : true

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only academic session access. Contact an administrator for academic.sessions.manage permission."
  } else if (!allBranches) {
    mutationsBlockedReason =
      "All-branch authorization is required to create or manage institute-wide academic sessions."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Academic session changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or update academic sessions."
  } else if (!isAcademicEntitlementEnabled) {
    mutationsBlockedReason =
      "Academic management (academic.enabled) is disabled on your current subscription plan."
  }

  const canMutate =
    canManage &&
    allBranches &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isAcademicEntitlementEnabled

  const canEditSession = (session: AcademicSession) =>
    canMutate && session.status !== "archived"

  const canActivateSession = (session: AcademicSession) =>
    canMutate && session.status === "upcoming"

  const canCompleteSession = (session: AcademicSession) =>
    canMutate &&
    (session.status === "upcoming" || session.status === "active")

  const canArchiveSession = (session: AcademicSession) =>
    canMutate && session.status !== "archived"

  return {
    canRead,
    canManage,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isAcademicEntitlementEnabled,
    canCreateSession: canMutate,
    mutationsBlockedReason,
    canEditSession,
    canActivateSession,
    canCompleteSession,
    canArchiveSession,
  }
}
