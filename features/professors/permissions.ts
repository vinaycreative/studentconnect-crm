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

import type { InstituteProfessorDetail, StaffMemberSummary } from "./types"

export const PROFESSOR_FEATURE_KEY = "professors.limit"
export const ACADEMIC_ENABLED_FEATURE_KEY = "academic.enabled"

export type ProfessorCapabilities = {
  canRead: boolean
  canManage: boolean
  canReadExpertise: boolean
  canManageExpertise: boolean
  canReadSubjects: boolean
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
  isProfessorEntitlementEnabled: boolean
  isAcademicEntitlementEnabled: boolean
  isProfessorLimitReached: boolean
  canCreateProfessor: boolean
  canMutateExpertise: boolean
  createBlockedReason: string | null
  mutationsBlockedReason: string | null
  expertiseMutationsBlockedReason: string | null
  isOwnerProtectedTarget: (
    member: Pick<StaffMemberSummary, "is_owner">,
  ) => boolean
  canEditProfessor: (professor: InstituteProfessorDetail) => boolean
  canDeactivateProfessor: (professor: InstituteProfessorDetail) => boolean
  canReactivateProfessor: (professor: InstituteProfessorDetail) => boolean
  canArchiveProfessor: (professor: InstituteProfessorDetail) => boolean
  canEditMemberPersonalInfo: (professor: InstituteProfessorDetail) => boolean
  canAssignProfessorExpertise: (
    professor: Pick<InstituteProfessorDetail, "status">,
  ) => boolean
  canRemoveProfessorExpertise: (
    professor?: Pick<InstituteProfessorDetail, "status"> | null,
  ) => boolean
  canDelegateRole: (role: InstituteRoleWithPermissions) => boolean
  canAssignBranch: (branchId: string) => boolean
  isBranchInScope: (branchId: string) => boolean
}

export function resolveProfessorCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  professorEntitlement?: EffectiveEntitlement | null
  professorUsageMetric?: ResourceUsageMetric | null
  academicEntitlement?: EffectiveEntitlement | null
  hasResolvedEntitlements?: boolean
  businessOperationsEnabled?: boolean
}): ProfessorCapabilities {
  const {
    auth,
    institute,
    professorEntitlement,
    professorUsageMetric,
    academicEntitlement,
    hasResolvedEntitlements,
    businessOperationsEnabled,
  } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasAnyPermission(auth, [
    "professors.read",
    "professors.manage",
  ])
  const canManage = hasPermission(auth, "professors.manage")
  const canReadExpertise = hasAnyPermission(auth, [
    "academic.professor_assignments.read",
    "academic.professor_assignments.manage",
  ])
  const canManageExpertise = hasPermission(
    auth,
    "academic.professor_assignments.manage",
  )
  const canReadSubjects = hasAnyPermission(auth, [
    "academic.subjects.read",
    "academic.subjects.manage",
  ])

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

  // Only block via professorEntitlement/professorUsageMetric when explicitly present;
  // never infer professor limits from employees.limit (docs/api/professors.md).
  const entitlementFlag =
    professorUsageMetric?.is_enabled ?? professorEntitlement?.is_enabled
  const isProfessorEntitlementEnabled = entitlementFlag !== false

  const isProfessorLimitReached = Boolean(
    professorUsageMetric &&
      professorUsageMetric.is_enabled &&
      !professorUsageMetric.unlimited &&
      (professorUsageMetric.exceeded ||
        (professorUsageMetric.remaining !== null &&
          professorUsageMetric.remaining <= 0)),
  )

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only professor access. Contact an administrator for professors.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Professor changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or update professors."
  } else if (!isProfessorEntitlementEnabled) {
    mutationsBlockedReason =
      "Professor management is disabled on your current subscription plan."
  }

  let createBlockedReason = mutationsBlockedReason
  if (!createBlockedReason && isProfessorLimitReached) {
    const used = professorUsageMetric?.used
    const limit = professorUsageMetric?.limit_value
    createBlockedReason =
      used !== null && used !== undefined && limit !== null && limit !== undefined
        ? `Professor limit reached (${used} of ${limit} used).`
        : "Professor limit reached for your current subscription plan."
  }

  const canMutateProfessors =
    canManage &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isProfessorEntitlementEnabled

  const isAcademicEntitlementEnabled =
    academicEntitlement !== undefined && academicEntitlement !== null
      ? academicEntitlement.is_enabled
      : hasResolvedEntitlements
        ? false
        : true

  let expertiseMutationsBlockedReason: string | null = null
  if (!canManageExpertise) {
    expertiseMutationsBlockedReason =
      "You have read-only subject expertise access. Contact an administrator for academic.professor_assignments.manage permission."
  } else if (!isInstituteActive) {
    expertiseMutationsBlockedReason =
      "Subject expertise changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    expertiseMutationsBlockedReason =
      "An active subscription or trial is required to manage professor subject expertise."
  } else if (!isAcademicEntitlementEnabled) {
    expertiseMutationsBlockedReason =
      "Academic management (academic.enabled) is disabled on your current subscription plan."
  }

  const canMutateExpertise =
    canManageExpertise &&
    isInstituteActive &&
    isBusinessOperationsEnabled &&
    isAcademicEntitlementEnabled

  const canMutateMembers =
    canManageMembers && isInstituteActive && isBusinessOperationsEnabled

  const canCreateProfessor = canMutateProfessors && !isProfessorLimitReached

  const isOwnerProtectedTarget = (
    member: Pick<StaffMemberSummary, "is_owner">,
  ) => member.is_owner && !isOwner

  const canEditProfessor = (professor: InstituteProfessorDetail) =>
    canMutateProfessors &&
    professor.status !== "archived" &&
    !isOwnerProtectedTarget(professor.member)

  const canDeactivateProfessor = (professor: InstituteProfessorDetail) =>
    canMutateProfessors &&
    professor.status === "active" &&
    !isOwnerProtectedTarget(professor.member)

  const canReactivateProfessor = (professor: InstituteProfessorDetail) =>
    canMutateProfessors &&
    professor.status === "inactive" &&
    professor.member.status === "active" &&
    !isOwnerProtectedTarget(professor.member)

  const canArchiveProfessor = (professor: InstituteProfessorDetail) =>
    canMutateProfessors &&
    professor.status !== "archived" &&
    !isOwnerProtectedTarget(professor.member)

  const canEditMemberPersonalInfo = (professor: InstituteProfessorDetail) =>
    canMutateMembers &&
    professor.member.status !== "archived" &&
    !isOwnerProtectedTarget(professor.member)

  const canAssignProfessorExpertise = (
    professor: Pick<InstituteProfessorDetail, "status">,
  ) => canMutateExpertise && professor.status === "active"

  const canRemoveProfessorExpertise = (
    professor?: Pick<InstituteProfessorDetail, "status"> | null,
  ) => canMutateExpertise && (professor ? professor.status !== "archived" : true)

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
    canReadExpertise,
    canManageExpertise,
    canReadSubjects,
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
    isProfessorEntitlementEnabled,
    isAcademicEntitlementEnabled,
    isProfessorLimitReached,
    canCreateProfessor,
    canMutateExpertise,
    createBlockedReason,
    mutationsBlockedReason,
    expertiseMutationsBlockedReason,
    isOwnerProtectedTarget,
    canEditProfessor,
    canDeactivateProfessor,
    canReactivateProfessor,
    canArchiveProfessor,
    canEditMemberPersonalInfo,
    canAssignProfessorExpertise,
    canRemoveProfessorExpertise,
    canDelegateRole,
    canAssignBranch: isBranchInScope,
    isBranchInScope,
  }
}
