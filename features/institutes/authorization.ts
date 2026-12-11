import type { BranchSummary, SelfAuthorizationResult } from "./types"

/**
 * Declarative permission / ownership requirement for routes, nav items, and UI actions.
 */
export type AccessRequirement = {
  /** User must hold at least one of these permission keys (owners qualify automatically). */
  anyPermissions?: readonly string[]
  /** User must hold every one of these permission keys (owners qualify automatically). */
  allPermissions?: readonly string[]
  /** Restricts access strictly to the active primary institute owner. */
  ownerOnly?: boolean
}

export type AuthorizationHelpers = {
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: readonly string[]) => boolean
  hasAllPermissions: (permissions: readonly string[]) => boolean
  isOwner: () => boolean
  hasAllBranchAccess: () => boolean
  hasBranchAccess: (branchId: string) => boolean
  canAccess: (requirement?: AccessRequirement) => boolean
}

/**
 * Returns true only when the resolved authorization explicitly marks the
 * current member as the active primary institute owner.
 */
export function isOwner(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  return auth?.is_owner === true
}

/**
 * Checks whether the current member holds a specific permission key.
 * Denies by default when authorization is unavailable or loading.
 * Never infers permissions from role names or raw role arrays.
 */
export function hasPermission(
  auth: SelfAuthorizationResult | null | undefined,
  permission: string
): boolean {
  if (!auth || !permission) {
    return false
  }
  if (auth.is_owner) {
    return true
  }
  return auth.effective_permissions.includes(permission)
}

/**
 * Checks whether the current member holds at least one of the given permission keys.
 * Denies by default when authorization is unavailable or loading.
 */
export function hasAnyPermission(
  auth: SelfAuthorizationResult | null | undefined,
  permissions: readonly string[]
): boolean {
  if (!auth || permissions.length === 0) {
    return false
  }
  if (auth.is_owner) {
    return true
  }
  return permissions.some((permission) =>
    auth.effective_permissions.includes(permission)
  )
}

/**
 * Checks whether the current member holds all of the given permission keys.
 * Denies by default when authorization is unavailable or loading.
 */
export function hasAllPermissions(
  auth: SelfAuthorizationResult | null | undefined,
  permissions: readonly string[]
): boolean {
  if (!auth) {
    return false
  }
  if (permissions.length === 0) {
    return true
  }
  if (auth.is_owner) {
    return true
  }
  return permissions.every((permission) =>
    auth.effective_permissions.includes(permission)
  )
}

/**
 * Checks whether the current member has administrative access to all branches.
 * Separate from role permissions and subscription entitlements.
 */
export function hasAllBranchAccess(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  if (!auth) {
    return false
  }
  return auth.is_owner || auth.branch_access.is_all_branches
}

/**
 * Checks whether a specific branch UUID is within the current member's branch scope.
 */
export function hasBranchAccess(
  auth: SelfAuthorizationResult | null | undefined,
  branchId: string
): boolean {
  if (!auth || !branchId) {
    return false
  }
  if (hasAllBranchAccess(auth)) {
    return true
  }
  return auth.branch_access.branch_ids.includes(branchId)
}

/**
 * Evaluates a declarative AccessRequirement against resolved self-authorization.
 * When `requirement` is provided, denies by default if `auth` is null/undefined.
 * When `requirement` is omitted, still requires resolved authorization (`Boolean(auth)`).
 */
export function canAccessRequirement(
  auth: SelfAuthorizationResult | null | undefined,
  requirement?: AccessRequirement
): boolean {
  if (!auth) {
    return false
  }
  if (!requirement) {
    return true
  }
  if (requirement.ownerOnly && !isOwner(auth)) {
    return false
  }
  if (
    requirement.anyPermissions &&
    requirement.anyPermissions.length > 0 &&
    !hasAnyPermission(auth, requirement.anyPermissions)
  ) {
    return false
  }
  if (
    requirement.allPermissions &&
    requirement.allPermissions.length > 0 &&
    !hasAllPermissions(auth, requirement.allPermissions)
  ) {
    return false
  }
  return true
}

/**
 * Binds authorization utilities to a resolved SelfAuthorizationResult (or null while loading).
 */
export function createAuthorizationHelpers(
  auth: SelfAuthorizationResult | null | undefined
): AuthorizationHelpers {
  return {
    hasPermission: (permission: string) => hasPermission(auth, permission),
    hasAnyPermission: (permissions: readonly string[]) =>
      hasAnyPermission(auth, permissions),
    hasAllPermissions: (permissions: readonly string[]) =>
      hasAllPermissions(auth, permissions),
    isOwner: () => isOwner(auth),
    hasAllBranchAccess: () => hasAllBranchAccess(auth),
    hasBranchAccess: (branchId: string) => hasBranchAccess(auth, branchId),
    canAccess: (requirement?: AccessRequirement) =>
      canAccessRequirement(auth, requirement),
  }
}

export function getAuthorizedBranchIds(
  auth: SelfAuthorizationResult | null | undefined
): readonly string[] {
  return auth?.branch_access.branch_ids ?? []
}

export function getAuthorizedBranches(
  auth: SelfAuthorizationResult | null | undefined
): readonly BranchSummary[] {
  return auth?.branch_access.branches ?? []
}
