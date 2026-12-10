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

import type {
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InstituteRoleWithPermissions,
} from "./types"

export type MemberCapabilities = {
  canRead: boolean
  canManageMembers: boolean
  canInviteMembers: boolean
  canManageRoles: boolean
  canReadRoles: boolean
  canManageBranches: boolean
  canReadBranches: boolean
  hasAllBranchScope: boolean
  isOwner: boolean
  isInstituteActive: boolean
  isBusinessOperationsEnabled: boolean
  canCreateMember: boolean
  createBlockedReason: string | null
  memberMutationsBlockedReason: string | null
  inviteMutationsBlockedReason: string | null
  canEditMember: (member: InstituteMemberDetail) => boolean
  canDeactivateMember: (member: InstituteMemberDetail) => boolean
  canReactivateMember: (member: InstituteMemberDetail) => boolean
  canArchiveMember: (member: InstituteMemberDetail) => boolean
  canInviteMember: (member: InstituteMemberDetail) => boolean
  canResendInvitation: (invitation: InstituteMemberInvitation) => boolean
  canRevokeInvitation: (invitation: InstituteMemberInvitation) => boolean
  canManageMemberRoles: (member: InstituteMemberDetail) => boolean
  canManageMemberBranches: (member: InstituteMemberDetail) => boolean
  isOwnerProtectedTarget: (member: Pick<InstituteMemberDetail, "is_owner">) => boolean
  canDelegateRole: (role: InstituteRoleWithPermissions) => boolean
  canAssignBranch: (branchId: string) => boolean
}

export function resolveMemberCapabilities(options: {
  auth: SelfAuthorizationResult | null | undefined
  institute: InstituteWithMembership | null | undefined
  businessOperationsEnabled?: boolean
}): MemberCapabilities {
  const { auth, institute, businessOperationsEnabled } = options

  const isOwner = isInstituteOwner(auth)
  const canRead = hasAnyPermission(auth, [
    "members.read",
    "members.manage",
    "members.invite",
  ])
  const canManageMembers = hasPermission(auth, "members.manage")
  const canInviteMembers = hasPermission(auth, "members.invite")
  const canManageRoles = hasPermission(auth, "roles.manage")
  const canReadRoles = hasAnyPermission(auth, ["roles.manage", "members.manage"])
  const canManageBranches = hasAnyPermission(auth, [
    "members.manage",
    "branches.manage",
  ])
  const canReadBranches = hasAnyPermission(auth, [
    "branches.read",
    "branches.manage",
  ])
  const allBranches = hasAllBranchAccess(auth)

  const isInstituteActive = institute ? institute.status === "active" : false
  const isBusinessOperationsEnabled =
    businessOperationsEnabled ??
    Boolean(institute?.workspace_state.business_operations_enabled)

  let memberMutationsBlockedReason: string | null = null
  if (!canManageMembers) {
    memberMutationsBlockedReason =
      "You don't have members.manage permission to create, edit, or change member lifecycle."
  } else if (!isInstituteActive) {
    memberMutationsBlockedReason =
      "Member management changes are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    memberMutationsBlockedReason =
      "An active subscription or trial is required to create or modify members."
  }

  let inviteMutationsBlockedReason: string | null = null
  if (!canInviteMembers) {
    inviteMutationsBlockedReason =
      "You don't have members.invite permission to send, resend, or revoke invitations."
  } else if (!isInstituteActive) {
    inviteMutationsBlockedReason =
      "Invitation actions are unavailable until this institute is active."
  } else if (!isBusinessOperationsEnabled) {
    inviteMutationsBlockedReason =
      "An active subscription or trial is required to send or manage invitations."
  }

  const canMutateMembers =
    canManageMembers && isInstituteActive && isBusinessOperationsEnabled
  const canMutateInvites =
    canInviteMembers && isInstituteActive && isBusinessOperationsEnabled
  const canMutateRoles =
    canManageRoles && isInstituteActive && isBusinessOperationsEnabled
  const canMutateBranches =
    canManageBranches && isInstituteActive && isBusinessOperationsEnabled

  const isOwnerProtectedTarget = (
    member: Pick<InstituteMemberDetail, "is_owner">,
  ) => member.is_owner && !isOwner

  const canEditMember = (member: InstituteMemberDetail) =>
    canMutateMembers &&
    member.status !== "archived" &&
    !isOwnerProtectedTarget(member)

  const canDeactivateMember = (member: InstituteMemberDetail) =>
    canMutateMembers && member.status === "active" && !member.is_owner

  const canReactivateMember = (member: InstituteMemberDetail) =>
    canMutateMembers && member.status === "inactive"

  const canArchiveMember = (member: InstituteMemberDetail) =>
    canMutateMembers && member.status !== "archived" && !member.is_owner

  const canInviteMember = (member: InstituteMemberDetail) =>
    canMutateInvites &&
    member.status === "active" &&
    member.auth_id === null &&
    !member.has_crm_access &&
    member.latest_invitation?.status !== "pending"

  const canResendInvitation = (invitation: InstituteMemberInvitation) =>
    canMutateInvites && invitation.status === "pending"

  const canRevokeInvitation = (invitation: InstituteMemberInvitation) =>
    canMutateInvites && invitation.status === "pending"

  const canManageMemberRoles = (member: InstituteMemberDetail) =>
    canMutateRoles &&
    member.status === "active" &&
    !isOwnerProtectedTarget(member)

  const canManageMemberBranches = (member: InstituteMemberDetail) =>
    canMutateBranches &&
    member.status !== "archived" &&
    !isOwnerProtectedTarget(member)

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

  const canAssignBranch = (branchId: string) => hasBranchAccess(auth, branchId)

  return {
    canRead,
    canManageMembers,
    canInviteMembers,
    canManageRoles,
    canReadRoles,
    canManageBranches,
    canReadBranches,
    hasAllBranchScope: allBranches,
    isOwner,
    isInstituteActive,
    isBusinessOperationsEnabled,
    canCreateMember: canMutateMembers,
    createBlockedReason: memberMutationsBlockedReason,
    memberMutationsBlockedReason,
    inviteMutationsBlockedReason,
    canEditMember,
    canDeactivateMember,
    canReactivateMember,
    canArchiveMember,
    canInviteMember,
    canResendInvitation,
    canRevokeInvitation,
    canManageMemberRoles,
    canManageMemberBranches,
    isOwnerProtectedTarget,
    canDelegateRole,
    canAssignBranch,
  }
}
