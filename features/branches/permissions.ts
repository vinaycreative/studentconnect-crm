import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import type {
  EffectiveEntitlement,
  ResourceUsageMetric,
} from "@/features/subscriptions"

import type { InstituteBranch } from "./types"

export const BRANCH_FEATURE_KEY = "branches.limit"

export type BranchCapabilities = {
  canRead: boolean
  canManage: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isBranchEntitlementEnabled: boolean
  isBranchLimitReached: boolean
  canCreateBranch: boolean
  canSetDefaultBranch: boolean
  createBlockedReason: string | null
  mutationsBlockedReason: string | null
  canEditBranch: (branch: InstituteBranch) => boolean
  canActivateBranch: (branch: InstituteBranch) => boolean
  canDeactivateBranch: (branch: InstituteBranch) => boolean
  canArchiveBranch: (branch: InstituteBranch) => boolean
  canMakeDefaultBranch: (branch: InstituteBranch) => boolean
  isBranchInScope: (branchId: string) => boolean
}

export function hasBranchReadPermission(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  if (!auth) {
    return false
  }
  if (auth.is_owner) {
    return true
  }
  return (
    auth.effective_permissions.includes("branches.read") ||
    auth.effective_permissions.includes("branches.manage")
  )
}

export function hasBranchManagePermission(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  if (!auth) {
    return false
  }
  if (auth.is_owner) {
    return true
  }
  return auth.effective_permissions.includes("branches.manage")
}

export function hasAllBranchScope(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  if (!auth) {
    return false
  }
  return auth.is_owner || auth.branch_access.is_all_branches
}

export function isBranchWithinAuthorScope(
  auth: SelfAuthorizationResult | null | undefined,
  branchId: string
): boolean {
  if (!auth) {
    return false
  }
  if (hasAllBranchScope(auth)) {
    return true
  }
  return auth.branch_access.branch_ids.includes(branchId)
}

export function resolveBranchMutationEligibility(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  branchEntitlement?: EffectiveEntitlement | null
  branchUsageMetric?: ResourceUsageMetric | null
}): BranchCapabilities {
  const { auth, institute, branchEntitlement, branchUsageMetric } = options

  const isOwner = Boolean(auth?.is_owner)
  const canRead = hasBranchReadPermission(auth)
  const canManage = hasBranchManagePermission(auth)
  const allBranches = hasAllBranchScope(auth)

  const isInstituteActive = institute ? institute.status === "active" : false
  const isBusinessOperationsEnabled = Boolean(
    institute?.workspace_state.business_operations_enabled
  )

  const entitlementFlag =
    branchUsageMetric?.is_enabled ?? branchEntitlement?.is_enabled
  const isBranchEntitlementEnabled = entitlementFlag !== false

  const isBranchLimitReached = Boolean(
    branchUsageMetric &&
      branchUsageMetric.is_enabled &&
      !branchUsageMetric.unlimited &&
      (branchUsageMetric.exceeded ||
        (branchUsageMetric.remaining !== null &&
          branchUsageMetric.remaining <= 0))
  )

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only branch access. Contact an administrator for branches.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Branch changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or update branches."
  } else if (!isBranchEntitlementEnabled) {
    mutationsBlockedReason =
      "Branch management is disabled on your current subscription plan."
  }

  let createBlockedReason = mutationsBlockedReason
  if (!createBlockedReason && !allBranches) {
    createBlockedReason =
      "Creating branches requires all-branch access or institute ownership."
  } else if (!createBlockedReason && isBranchLimitReached) {
    const used = branchUsageMetric?.used
    const limit = branchUsageMetric?.limit_value
    createBlockedReason =
      used !== null && used !== undefined && limit !== null && limit !== undefined
        ? `Branch limit reached (${used} of ${limit} used).`
        : "Branch limit reached for your current plan."
  }

  const canMutateLifecycleOrEdit =
    canManage &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isBranchEntitlementEnabled

  const canCreateBranch =
    canMutateLifecycleOrEdit && allBranches && !isBranchLimitReached

  const canSetDefaultBranch = canMutateLifecycleOrEdit && allBranches

  const isBranchInScope = (branchId: string) =>
    isBranchWithinAuthorScope(auth, branchId)

  const canEditBranch = (branch: InstituteBranch) =>
    canMutateLifecycleOrEdit &&
    branch.status !== "archived" &&
    isBranchInScope(branch.id)

  const canActivateBranch = (branch: InstituteBranch) =>
    canMutateLifecycleOrEdit &&
    branch.status === "inactive" &&
    isBranchInScope(branch.id)

  const canDeactivateBranch = (branch: InstituteBranch) =>
    canMutateLifecycleOrEdit &&
    branch.status === "active" &&
    isBranchInScope(branch.id) &&
    (!branch.is_default || allBranches)

  const canArchiveBranch = (branch: InstituteBranch) =>
    canMutateLifecycleOrEdit &&
    branch.status !== "archived" &&
    isBranchInScope(branch.id) &&
    (!branch.is_default || allBranches)

  const canMakeDefaultBranch = (branch: InstituteBranch) =>
    canSetDefaultBranch &&
    branch.status === "active" &&
    !branch.is_default &&
    isBranchInScope(branch.id)

  return {
    canRead,
    canManage,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isBranchEntitlementEnabled,
    isBranchLimitReached,
    canCreateBranch,
    canSetDefaultBranch,
    createBlockedReason,
    mutationsBlockedReason,
    canEditBranch,
    canActivateBranch,
    canDeactivateBranch,
    canArchiveBranch,
    canMakeDefaultBranch,
    isBranchInScope,
  }
}
