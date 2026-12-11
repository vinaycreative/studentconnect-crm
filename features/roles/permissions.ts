import {
  hasAnyPermission,
  hasPermission,
  isOwner as isInstituteOwner,
} from "@/features/institutes/authorization"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"

import type { InstituteRoleWithPermissions } from "./types"

export type RoleCapabilities = {
  canRead: boolean
  canManage: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  canCreateRole: boolean
  createBlockedReason: string | null
  mutationsBlockedReason: string | null
  isPredefinedRole: (role: InstituteRoleWithPermissions) => boolean
  isAdministratorRole: (role: InstituteRoleWithPermissions) => boolean
  canEditRoleDetails: (role: InstituteRoleWithPermissions) => boolean
  canCustomizeRolePermissions: (role: InstituteRoleWithPermissions) => boolean
  canEditOrCustomizeRole: (role: InstituteRoleWithPermissions) => boolean
  canArchiveRole: (role: InstituteRoleWithPermissions) => boolean
  canAssignPermissionKey: (permissionKey: string) => boolean
}

export function isPredefinedRole(
  role: Pick<InstituteRoleWithPermissions, "system_key">
): boolean {
  return role.system_key !== null
}

export function isAdministratorRole(
  role: Pick<InstituteRoleWithPermissions, "system_key">
): boolean {
  return role.system_key === "administrator"
}

export function hasRolesReadPermission(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  return hasAnyPermission(auth, ["roles.manage", "members.manage"])
}

export function hasRolesManagePermission(
  auth: SelfAuthorizationResult | null | undefined
): boolean {
  return hasPermission(auth, "roles.manage")
}

export function resolveRoleCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  businessOperationsEnabled?: boolean
}): RoleCapabilities {
  const { auth, institute, businessOperationsEnabled } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasRolesReadPermission(auth)
  const canManage = hasRolesManagePermission(auth)

  const isInstituteActive = institute ? institute.status === "active" : false
  const isBusinessOperationsEnabled =
    businessOperationsEnabled ??
    Boolean(institute?.workspace_state.business_operations_enabled)

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only access to roles and permissions. Contact an administrator for roles.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Role changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or modify roles."
  }

  const canMutate =
    canManage && isInstituteActive && isBusinessOperationsEnabled

  const canEditRoleDetails = (role: InstituteRoleWithPermissions) =>
    canMutate && role.status !== "archived" && !isPredefinedRole(role)

  const canCustomizeRolePermissions = (role: InstituteRoleWithPermissions) =>
    canMutate && role.status !== "archived" && !isAdministratorRole(role)

  const canEditOrCustomizeRole = (role: InstituteRoleWithPermissions) =>
    canEditRoleDetails(role) || canCustomizeRolePermissions(role)

  const canArchiveRole = (role: InstituteRoleWithPermissions) =>
    canMutate && role.status !== "archived" && !isPredefinedRole(role)

  const canAssignPermissionKey = (permissionKey: string) =>
    hasPermission(auth, permissionKey)

  return {
    canRead,
    canManage,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    canCreateRole: canMutate,
    createBlockedReason: mutationsBlockedReason,
    mutationsBlockedReason,
    isPredefinedRole,
    isAdministratorRole,
    canEditRoleDetails,
    canCustomizeRolePermissions,
    canEditOrCustomizeRole,
    canArchiveRole,
    canAssignPermissionKey,
  }
}
