import {
  hasAllBranchAccess,
  hasAnyPermission,
  hasBranchAccess,
  hasPermission,
  isOwner as isInstituteOwner,
} from "@/features/institutes/authorization"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import type { InstituteRoleWithPermissions } from "@/features/roles/types"
import type {
  EffectiveEntitlement,
  ResourceUsageMetric,
} from "@/features/subscriptions"

import type { InstituteEmployeeDetail, StaffMemberSummary } from "./types"

export const EMPLOYEE_FEATURE_KEY = "employees.limit"

export type EmployeeCapabilities = {
  canRead: boolean
  canManage: boolean
  canReadMembers: boolean
  canManageMembers: boolean
  canReadRoles: boolean
  canManageRoles: boolean
  canReadBranches: boolean
  canManageBranches: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isEmployeeEntitlementEnabled: boolean
  isEmployeeLimitReached: boolean
  canCreateEmployee: boolean
  createBlockedReason: string | null
  mutationsBlockedReason: string | null
  isOwnerProtectedTarget: (
    member: Pick<StaffMemberSummary, "is_owner">,
  ) => boolean
  canEditEmployee: (employee: InstituteEmployeeDetail) => boolean
  canDeactivateEmployee: (employee: InstituteEmployeeDetail) => boolean
  canReactivateEmployee: (employee: InstituteEmployeeDetail) => boolean
  canTerminateEmployee: (employee: InstituteEmployeeDetail) => boolean
  canArchiveEmployee: (employee: InstituteEmployeeDetail) => boolean
  canEditMemberPersonalInfo: (employee: InstituteEmployeeDetail) => boolean
  canManageMemberRoles: (employee: InstituteEmployeeDetail) => boolean
  canManageMemberBranches: (employee: InstituteEmployeeDetail) => boolean
  canDelegateRole: (role: InstituteRoleWithPermissions) => boolean
  canAssignBranch: (branchId: string) => boolean
  isBranchInScope: (branchId: string) => boolean
}

export function resolveEmployeeCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  employeeEntitlement?: EffectiveEntitlement | null
  employeeUsageMetric?: ResourceUsageMetric | null
  businessOperationsEnabled?: boolean
  hasResolvedEntitlements?: boolean
}): EmployeeCapabilities {
  const {
    auth,
    institute,
    employeeEntitlement,
    employeeUsageMetric,
    businessOperationsEnabled,
    hasResolvedEntitlements,
  } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasAnyPermission(auth, ["employees.read", "employees.manage"])
  const canManage = hasPermission(auth, "employees.manage")

  const canReadMembers = hasAnyPermission(auth, [
    "members.read",
    "members.manage",
    "members.invite",
  ])
  const canManageMembers = hasPermission(auth, "members.manage")
  const canReadRoles = hasAnyPermission(auth, ["roles.manage", "members.manage"])
  const canManageRoles = hasPermission(auth, "roles.manage")
  const canReadBranches = hasAnyPermission(auth, [
    "branches.read",
    "branches.manage",
  ])
  const canManageBranches = hasAnyPermission(auth, [
    "members.manage",
    "branches.manage",
  ])
  const allBranches = hasAllBranchAccess(auth)

  const isInstituteActive = institute ? institute.status === "active" : false
  const isBusinessOperationsEnabled =
    businessOperationsEnabled ??
    Boolean(institute?.workspace_state.business_operations_enabled)

  const entitlementFlag =
    employeeUsageMetric?.is_enabled ?? employeeEntitlement?.is_enabled
  const isEmployeeEntitlementEnabled =
    entitlementFlag !== undefined
      ? entitlementFlag
      : hasResolvedEntitlements
        ? false
        : true

  const isEmployeeLimitReached = Boolean(
    employeeUsageMetric &&
      employeeUsageMetric.is_enabled &&
      !employeeUsageMetric.unlimited &&
      (employeeUsageMetric.exceeded ||
        (employeeUsageMetric.remaining !== null &&
          employeeUsageMetric.remaining <= 0)),
  )

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only employee access. Contact an administrator for employees.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Employee changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or update employees."
  } else if (!isEmployeeEntitlementEnabled) {
    mutationsBlockedReason =
      "Employee management is disabled on your current subscription plan."
  }

  let createBlockedReason = mutationsBlockedReason
  if (!createBlockedReason && isEmployeeLimitReached) {
    const used = employeeUsageMetric?.used
    const limit = employeeUsageMetric?.limit_value
    createBlockedReason =
      used !== null && used !== undefined && limit !== null && limit !== undefined
        ? `Employee limit reached (${used} of ${limit} used).`
        : "Employee limit reached for your current subscription plan."
  }

  const canMutateEmployees =
    canManage &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isEmployeeEntitlementEnabled

  const canMutateMembers =
    canManageMembers && isInstituteActive && isBusinessOperationsEnabled
  const canMutateMemberRoles =
    canManageRoles && isInstituteActive && isBusinessOperationsEnabled
  const canMutateMemberBranches =
    canManageBranches && isInstituteActive && isBusinessOperationsEnabled

  const canCreateEmployee = canMutateEmployees && !isEmployeeLimitReached

  const isOwnerProtectedTarget = (
    member: Pick<StaffMemberSummary, "is_owner">,
  ) => member.is_owner && !isOwner

  const canEditEmployee = (employee: InstituteEmployeeDetail) =>
    canMutateEmployees &&
    employee.status !== "terminated" &&
    employee.status !== "archived" &&
    !isOwnerProtectedTarget(employee.member)

  const canDeactivateEmployee = (employee: InstituteEmployeeDetail) =>
    canMutateEmployees &&
    employee.status === "active" &&
    !isOwnerProtectedTarget(employee.member)

  const canReactivateEmployee = (employee: InstituteEmployeeDetail) =>
    canMutateEmployees &&
    employee.status === "inactive" &&
    employee.member.status === "active" &&
    !isOwnerProtectedTarget(employee.member)

  const canTerminateEmployee = (employee: InstituteEmployeeDetail) =>
    canMutateEmployees &&
    (employee.status === "active" || employee.status === "inactive") &&
    !isOwnerProtectedTarget(employee.member)

  const canArchiveEmployee = (employee: InstituteEmployeeDetail) =>
    canMutateEmployees &&
    employee.status !== "archived" &&
    !isOwnerProtectedTarget(employee.member)

  const canEditMemberPersonalInfo = (employee: InstituteEmployeeDetail) =>
    canMutateMembers &&
    employee.member.status !== "archived" &&
    !isOwnerProtectedTarget(employee.member)

  const canManageMemberRoles = (employee: InstituteEmployeeDetail) =>
    canMutateMemberRoles &&
    employee.member.status === "active" &&
    !isOwnerProtectedTarget(employee.member)

  const canManageMemberBranches = (employee: InstituteEmployeeDetail) =>
    canMutateMemberBranches &&
    employee.member.status !== "archived" &&
    !isOwnerProtectedTarget(employee.member)

  const canDelegateRole = (role: InstituteRoleWithPermissions) => {
    if (role.status !== "active") {
      return false
    }
    if (isOwner) {
      return true
    }
    return role.permissions.every((permission) =>
      hasPermission(auth, permission.key),
    )
  }

  const isBranchInScope = (branchId: string) => hasBranchAccess(auth, branchId)

  return {
    canRead,
    canManage,
    canReadMembers,
    canManageMembers,
    canReadRoles,
    canManageRoles,
    canReadBranches,
    canManageBranches,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isEmployeeEntitlementEnabled,
    isEmployeeLimitReached,
    canCreateEmployee,
    createBlockedReason,
    mutationsBlockedReason,
    isOwnerProtectedTarget,
    canEditEmployee,
    canDeactivateEmployee,
    canReactivateEmployee,
    canTerminateEmployee,
    canArchiveEmployee,
    canEditMemberPersonalInfo,
    canManageMemberRoles,
    canManageMemberBranches,
    canDelegateRole,
    canAssignBranch: isBranchInScope,
    isBranchInScope,
  }
}
