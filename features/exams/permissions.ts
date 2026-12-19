import {
  hasAnyPermission,
  hasPermission,
} from "@/features/institutes/authorization"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import type { EffectiveEntitlement } from "@/features/subscriptions"

import { getLifecycleActionsForExam } from "./schema"
import type { AcademicExam, ExamLifecycleAction } from "./types"

export { getLifecycleActionsForExam }

export const ACADEMIC_ENABLED_FEATURE_KEY = "academic.enabled"

export type ExamCapabilities = {
  canRead: boolean
  canManage: boolean
  canCorrect: boolean
  canReadBranches: boolean
  canReadBatches: boolean
  canReadCourses: boolean
  canReadSubjects: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  isAcademicEntitlementEnabled: boolean
  canMutate: boolean
  mutationsBlockedReason: string | null
  canEditDraft: (exam: Pick<AcademicExam, "status">) => boolean
  canPerformAction: (
    exam: Pick<AcademicExam, "status" | "delivery_mode">,
    action: ExamLifecycleAction
  ) => boolean
  getAllowedActions: (
    exam: Pick<AcademicExam, "status" | "delivery_mode">
  ) => ExamLifecycleAction[]
}

export function getLifecycleActionsForStatus(
  status: AcademicExam["status"]
): ExamLifecycleAction[] {
  return getLifecycleActionsForExam({ status, delivery_mode: "offline" })
}

export function resolveExamCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  academicEntitlement?: EffectiveEntitlement | null
  hasResolvedEntitlements?: boolean
  businessOperationsEnabled?: boolean
}): ExamCapabilities {
  const {
    auth,
    institute,
    academicEntitlement,
    hasResolvedEntitlements,
    businessOperationsEnabled,
  } = options

  const canRead = hasAnyPermission(auth, [
    "academic.exams.read",
    "academic.exams.manage",
  ])
  const canManage = hasPermission(auth, "academic.exams.manage")
  const canCorrect = hasPermission(auth, "academic.exams.correct")
  const canReadBranches = hasAnyPermission(auth, [
    "institute.branches.read",
    "institute.branches.manage",
  ])
  const canReadBatches = hasAnyPermission(auth, [
    "academic.batches.read",
    "academic.batches.manage",
  ])
  const canReadCourses = hasAnyPermission(auth, [
    "academic.courses.read",
    "academic.courses.manage",
  ])
  const canReadSubjects = hasAnyPermission(auth, [
    "academic.subjects.read",
    "academic.subjects.manage",
  ])

  const isInstituteActive = institute ? institute.status === "active" : false
  const isBusinessOperationsEnabled =
    businessOperationsEnabled ??
    Boolean(institute?.workspace_state.business_operations_enabled)

  // Defer entitlement blocking to the backend when the current member cannot
  // resolve the owner entitlement catalog.
  const isAcademicEntitlementEnabled =
    academicEntitlement !== undefined && academicEntitlement !== null
      ? academicEntitlement.is_enabled
      : hasResolvedEntitlements
        ? false
        : true

  let mutationsBlockedReason: string | null = null
  if (!canManage) {
    mutationsBlockedReason =
      "You have read-only examination access. Contact an administrator for academic.exams.manage permission."
  } else if (!isInstituteActive) {
    mutationsBlockedReason =
      "Examination changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    mutationsBlockedReason =
      "An active subscription or trial is required to create or manage examinations."
  } else if (!isAcademicEntitlementEnabled) {
    mutationsBlockedReason =
      "Academic management (academic.enabled) is disabled on your current subscription plan."
  }

  const canMutate = mutationsBlockedReason === null

  return {
    canRead,
    canManage,
    canCorrect,
    canReadBranches,
    canReadBatches,
    canReadCourses,
    canReadSubjects,
    isInstituteActive,
    isBusinessOperationsEnabled,
    isAcademicEntitlementEnabled,
    canMutate,
    mutationsBlockedReason,
    canEditDraft: (exam) => canMutate && exam.status === "draft",
    canPerformAction: (exam, action) =>
      canMutate && getLifecycleActionsForExam(exam).includes(action),
    getAllowedActions: (exam) =>
      canMutate ? getLifecycleActionsForExam(exam) : [],
  }
}
