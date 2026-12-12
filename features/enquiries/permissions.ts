import { hasAnyPermission, hasPermission, hasBranchAccess, isOwner } from "@/features/institutes/authorization"
import type { SelfAuthorizationResult } from "@/features/institutes"
import type { InstituteWithMembership } from "@/features/auth/types"

export const ENQUIRY_READ_PERMISSIONS = ["student.enquiries.read", "student.enquiries.manage"] as const
export const ENQUIRY_MANAGE_PERMISSION = "student.enquiries.manage"
export function resolveEnquiryCapabilities(auth: SelfAuthorizationResult | null | undefined, institute: InstituteWithMembership | null | undefined, businessOperationsEnabled = true) {
  const canRead = hasAnyPermission(auth, ENQUIRY_READ_PERMISSIONS)
  const canManage = hasPermission(auth, ENQUIRY_MANAGE_PERMISSION)
  const isActive = institute?.status === "active"
  const canMutate = canManage && isActive && businessOperationsEnabled
  return { canRead, canManage, canMutate, isOwner: isOwner(auth), isActive, businessOperationsEnabled, hasBranchAccess: (branchId: string) => hasBranchAccess(auth, branchId), blockedReason: !canManage ? "You have read-only enquiry access." : !isActive ? "Enquiry changes are unavailable until this institute is active." : !businessOperationsEnabled ? "An active subscription is required to change enquiries." : null }
}
