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
import type { EffectiveEntitlement } from "@/features/subscriptions"

import type { AcademicCourse, CourseBranchAvailability } from "./types"

export const ACADEMIC_ENABLED_FEATURE_KEY = "academic.enabled"

export type CourseCapabilities = {
  canRead: boolean
  canManage: boolean
  canReadBranches: boolean
  canReadSubjects: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isAcademicEntitlementEnabled: boolean
  canMutateGlobal: boolean
  canManageAnyBranchPricing: boolean
  canCreateCourse: boolean
  globalMutationsBlockedReason: string | null
  branchPricingBlockedReason: string | null
  canEditCourse: (course: Pick<AcademicCourse, "status">) => boolean
  canDeactivateCourse: (course: Pick<AcademicCourse, "status">) => boolean
  canReactivateCourse: (course: Pick<AcademicCourse, "status">) => boolean
  canArchiveCourse: (course: Pick<AcademicCourse, "status">) => boolean
  canManageCourseAvailability: (
    course: Pick<AcademicCourse, "status">
  ) => boolean
  canManageCourseSubjects: (course: Pick<AcademicCourse, "status">) => boolean
  canManageBranchPricingForCourse: (
    course: Pick<AcademicCourse, "status">,
    branch?: Pick<CourseBranchAvailability, "branch_id" | "branch_status">
  ) => boolean
  isBranchInScope: (branchId: string) => boolean
}

export function resolveCourseCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  academicEntitlement?: EffectiveEntitlement | null
  hasResolvedEntitlements?: boolean
  businessOperationsEnabled?: boolean
}): CourseCapabilities {
  const {
    auth,
    institute,
    academicEntitlement,
    hasResolvedEntitlements,
    businessOperationsEnabled,
  } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasAnyPermission(auth, [
    "academic.courses.read",
    "academic.courses.manage",
  ])
  const canManage = hasPermission(auth, "academic.courses.manage")
  const canReadBranches = hasAnyPermission(auth, [
    "branches.read",
    "branches.manage",
  ])
  const canReadSubjects = hasAnyPermission(auth, [
    "academic.subjects.read",
    "academic.subjects.manage",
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

  let branchPricingBlockedReason: string | null = null
  if (!canManage) {
    branchPricingBlockedReason =
      "You have read-only course access. Contact an administrator for academic.courses.manage permission."
  } else if (!isInstituteActive) {
    branchPricingBlockedReason =
      "Course changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    branchPricingBlockedReason =
      "An active subscription or trial is required to create or update courses."
  } else if (!isAcademicEntitlementEnabled) {
    branchPricingBlockedReason =
      "Academic management (academic.enabled) is disabled on your current subscription plan."
  }

  let globalMutationsBlockedReason: string | null = branchPricingBlockedReason
  if (!globalMutationsBlockedReason && !allBranches) {
    globalMutationsBlockedReason =
      "All-branch authorization is required for institute-wide course management and subject mapping. You can still manage pricing for your accessible active branches."
  }

  const canManageAnyBranchPricing =
    canManage &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isAcademicEntitlementEnabled

  const canMutateGlobal = canManageAnyBranchPricing && allBranches

  const isBranchInScope = (branchId: string) => hasBranchAccess(auth, branchId)

  const canEditCourse = (course: Pick<AcademicCourse, "status">) =>
    canMutateGlobal && course.status !== "archived"

  const canDeactivateCourse = (course: Pick<AcademicCourse, "status">) =>
    canMutateGlobal && course.status === "active"

  const canReactivateCourse = (course: Pick<AcademicCourse, "status">) =>
    canMutateGlobal && course.status === "inactive"

  const canArchiveCourse = (course: Pick<AcademicCourse, "status">) =>
    canMutateGlobal && course.status !== "archived"

  const canManageCourseAvailability = (course: Pick<AcademicCourse, "status">) =>
    canMutateGlobal && course.status !== "archived"

  const canManageCourseSubjects = (course: Pick<AcademicCourse, "status">) =>
    canMutateGlobal && course.status !== "archived"

  const canManageBranchPricingForCourse = (
    course: Pick<AcademicCourse, "status">,
    branch?: Pick<CourseBranchAvailability, "branch_id" | "branch_status">
  ) => {
    if (!canManageAnyBranchPricing || course.status === "archived") {
      return false
    }
    if (!branch) {
      return true
    }
    return (
      branch.branch_status === "active" && isBranchInScope(branch.branch_id)
    )
  }

  return {
    canRead,
    canManage,
    canReadBranches,
    canReadSubjects,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isAcademicEntitlementEnabled,
    canMutateGlobal,
    canManageAnyBranchPricing,
    canCreateCourse: canMutateGlobal,
    globalMutationsBlockedReason,
    branchPricingBlockedReason,
    canEditCourse,
    canDeactivateCourse,
    canReactivateCourse,
    canArchiveCourse,
    canManageCourseAvailability,
    canManageCourseSubjects,
    canManageBranchPricingForCourse,
    isBranchInScope,
  }
}
