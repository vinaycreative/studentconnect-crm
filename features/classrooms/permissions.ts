import {
  hasAllBranchAccess,
  hasAnyPermission,
  hasBranchAccess,
  hasPermission,
  isOwner as isInstituteOwner,
} from "@/features/institutes/authorization"
import type {
  BranchSummary,
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import type { EffectiveEntitlement } from "@/features/subscriptions"

import type { InstituteClassroom } from "./types"

export const ACADEMIC_ENABLED_FEATURE_KEY = "academic.enabled"

export type ClassroomCapabilities = {
  canRead: boolean
  canManage: boolean
  canReadBranches: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isAcademicEntitlementEnabled: boolean
  hasAccessibleActiveBranches: boolean
  canMutateInBranchScope: boolean
  canCreateClassroom: boolean
  mutationsBlockedReason: string | null
  createBlockedReason: string | null
  isBranchInScope: (branchId: string) => boolean
  canEditClassroom: (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => boolean
  canDeactivateClassroom: (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => boolean
  canReactivateClassroom: (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => boolean
  canArchiveClassroom: (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => boolean
  getRowBlockedReason: (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => string | null
}

export function resolveClassroomCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  academicEntitlement?: EffectiveEntitlement | null
  hasResolvedEntitlements?: boolean
  accessibleBranches?: readonly BranchSummary[]
  businessOperationsEnabled?: boolean
}): ClassroomCapabilities {
  const {
    auth,
    institute,
    academicEntitlement,
    hasResolvedEntitlements,
    accessibleBranches,
    businessOperationsEnabled,
  } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasAnyPermission(auth, [
    "academic.classrooms.read",
    "academic.classrooms.manage",
  ])
  const canManage = hasPermission(auth, "academic.classrooms.manage")
  const canReadBranches = hasAnyPermission(auth, [
    "branches.read",
    "branches.manage",
  ])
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

  const isBranchInScope = (branchId: string) => hasBranchAccess(auth, branchId)

  const branchSource = accessibleBranches ?? auth?.branch_access.branches ?? []
  const hasAccessibleActiveBranches = branchSource.some(
    (branch) => branch.status === "active" && isBranchInScope(branch.id)
  )

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only classroom access. Contact an administrator for academic.classrooms.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Classroom changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or update classrooms."
  } else if (!isAcademicEntitlementEnabled) {
    mutationsBlockedReason =
      "Academic management (academic.enabled) is disabled on your current subscription plan."
  }

  let createBlockedReason = mutationsBlockedReason
  if (!createBlockedReason && !hasAccessibleActiveBranches) {
    createBlockedReason =
      "An accessible active branch is required before creating classrooms."
  }

  const canMutateInBranchScope =
    canManage &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isAcademicEntitlementEnabled

  const canCreateClassroom =
    canMutateInBranchScope && hasAccessibleActiveBranches

  const canMutateClassroom = (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) =>
    canMutateInBranchScope &&
    classroom.status !== "archived" &&
    classroom.branch.status === "active" &&
    isBranchInScope(classroom.branch_id)

  const canEditClassroom = (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => canMutateClassroom(classroom)

  const canDeactivateClassroom = (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => canMutateClassroom(classroom) && classroom.status === "active"

  const canReactivateClassroom = (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => canMutateClassroom(classroom) && classroom.status === "inactive"

  const canArchiveClassroom = (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ) => canMutateClassroom(classroom)

  const getRowBlockedReason = (
    classroom: Pick<InstituteClassroom, "status" | "branch_id" | "branch">
  ): string | null => {
    if (mutationsBlockedReason) {
      return mutationsBlockedReason
    }
    if (classroom.status === "archived") {
      return "Archived classrooms are read-only and cannot be edited or restored."
    }
    if (classroom.branch.status !== "active") {
      return `Branch "${classroom.branch.name}" is ${classroom.branch.status}. Activate the branch before modifying its classrooms.`
    }
    if (!isBranchInScope(classroom.branch_id)) {
      return "You do not have branch access to modify this classroom."
    }
    return null
  }

  return {
    canRead,
    canManage,
    canReadBranches,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isAcademicEntitlementEnabled,
    hasAccessibleActiveBranches,
    canMutateInBranchScope,
    canCreateClassroom,
    mutationsBlockedReason,
    createBlockedReason,
    isBranchInScope,
    canEditClassroom,
    canDeactivateClassroom,
    canReactivateClassroom,
    canArchiveClassroom,
    getRowBlockedReason,
  }
}
