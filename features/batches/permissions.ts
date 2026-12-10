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

import type { AcademicBatch } from "./types"

export const ACADEMIC_ENABLED_FEATURE_KEY = "academic.enabled"

type BatchMutationTarget = Pick<
  AcademicBatch,
  "status" | "branch_id" | "branch"
>

export type BatchCapabilities = {
  canRead: boolean
  canManage: boolean
  canReadBranches: boolean
  canReadCourses: boolean
  canReadSessions: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isAcademicEntitlementEnabled: boolean
  hasAccessibleActiveBranches: boolean
  canMutateInBranchScope: boolean
  canCreateBatch: boolean
  mutationsBlockedReason: string | null
  createBlockedReason: string | null
  isBranchInScope: (branchId: string) => boolean
  canEditBatch: (batch: BatchMutationTarget) => boolean
  canActivateBatch: (batch: BatchMutationTarget) => boolean
  canCompleteBatch: (batch: BatchMutationTarget) => boolean
  canCancelBatch: (batch: BatchMutationTarget) => boolean
  canArchiveBatch: (batch: BatchMutationTarget) => boolean
  getRowBlockedReason: (batch: BatchMutationTarget) => string | null
}

export function resolveBatchCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  academicEntitlement?: EffectiveEntitlement | null
  hasResolvedEntitlements?: boolean
  accessibleBranches?: readonly BranchSummary[]
  businessOperationsEnabled?: boolean
}): BatchCapabilities {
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
    "academic.batches.read",
    "academic.batches.manage",
  ])
  const canManage = hasPermission(auth, "academic.batches.manage")
  const canReadBranches = hasAnyPermission(auth, [
    "branches.read",
    "branches.manage",
  ])
  const canReadCourses = hasAnyPermission(auth, [
    "academic.courses.read",
    "academic.courses.manage",
  ])
  const canReadSessions = hasAnyPermission(auth, [
    "academic.sessions.read",
    "academic.sessions.manage",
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
      "You have read-only batch access. Contact an administrator for academic.batches.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Batch changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or update batches."
  } else if (!isAcademicEntitlementEnabled) {
    mutationsBlockedReason =
      "Academic management (academic.enabled) is disabled on your current subscription plan."
  }

  let createBlockedReason = mutationsBlockedReason
  if (!createBlockedReason && !hasAccessibleActiveBranches) {
    createBlockedReason =
      "An accessible active branch is required before creating batches."
  }

  const canMutateInBranchScope =
    canManage &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isAcademicEntitlementEnabled

  const canCreateBatch =
    canMutateInBranchScope && hasAccessibleActiveBranches

  const canMutateBatchInBranch = (batch: BatchMutationTarget) =>
    canMutateInBranchScope &&
    batch.status !== "archived" &&
    batch.branch.status === "active" &&
    isBranchInScope(batch.branch_id)

  const canEditBatch = (batch: BatchMutationTarget) =>
    canMutateBatchInBranch(batch) &&
    (batch.status === "upcoming" || batch.status === "active")

  const canActivateBatch = (batch: BatchMutationTarget) =>
    canMutateBatchInBranch(batch) && batch.status === "upcoming"

  const canCompleteBatch = (batch: BatchMutationTarget) =>
    canMutateBatchInBranch(batch) && batch.status === "active"

  const canCancelBatch = (batch: BatchMutationTarget) =>
    canMutateBatchInBranch(batch) &&
    (batch.status === "upcoming" || batch.status === "active")

  const canArchiveBatch = (batch: BatchMutationTarget) =>
    canMutateBatchInBranch(batch)

  const getRowBlockedReason = (batch: BatchMutationTarget): string | null => {
    if (mutationsBlockedReason) {
      return mutationsBlockedReason
    }
    if (batch.status === "archived") {
      return "Archived batches are read-only and cannot be modified or restored."
    }
    if (batch.branch.status !== "active") {
      return `Branch "${batch.branch.name}" is ${batch.branch.status}. Activate the branch before modifying its batches.`
    }
    if (!isBranchInScope(batch.branch_id)) {
      return "You do not have branch access to modify this batch."
    }
    if (batch.status === "completed") {
      return "Completed batches cannot be edited and can only be archived."
    }
    if (batch.status === "cancelled") {
      return "Cancelled batches cannot be edited and can only be archived."
    }
    return null
  }

  return {
    canRead,
    canManage,
    canReadBranches,
    canReadCourses,
    canReadSessions,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isAcademicEntitlementEnabled,
    hasAccessibleActiveBranches,
    canMutateInBranchScope,
    canCreateBatch,
    mutationsBlockedReason,
    createBlockedReason,
    isBranchInScope,
    canEditBatch,
    canActivateBatch,
    canCompleteBatch,
    canCancelBatch,
    canArchiveBatch,
    getRowBlockedReason,
  }
}
