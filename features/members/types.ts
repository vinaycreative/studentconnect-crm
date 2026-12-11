import type { z } from "zod"

import type {
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InstituteMemberRoleSummary,
  InvitationStatus,
} from "@/features/auth/types"
import type {
  BranchAccessType,
  BranchSummary,
  InstitutePermission,
  InstituteRoleWithPermissions,
} from "@/features/institutes/types"

import type {
  inviteMemberFormSchema,
  listInvitationsParamsSchema,
  listMembersParamsSchema,
  memberFormSchema,
  memberInvitationStatusFilterSchema,
  memberPaginationSchema,
  memberStatusSchema,
} from "./schema"

export type MemberStatus = z.infer<typeof memberStatusSchema>

export type {
  BranchAccessType,
  BranchSummary,
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InstituteMemberRoleSummary,
  InstitutePermission,
  InstituteRoleWithPermissions,
  InvitationStatus,
}

export type MemberPagination = z.infer<typeof memberPaginationSchema>
export type MemberInvitationStatusFilter = z.infer<
  typeof memberInvitationStatusFilterSchema
>

export type ListMembersParams = z.infer<typeof listMembersParamsSchema>
export type ListInvitationsParams = z.infer<typeof listInvitationsParamsSchema>

export type MembersListResult = {
  data: {
    members: InstituteMemberDetail[]
  }
  pagination: MemberPagination
}

export type InvitationsListResult = {
  data: {
    invitations: InstituteMemberInvitation[]
  }
  pagination: MemberPagination
}

export type MemberNotificationPreferencesInput = {
  email_enabled?: boolean
  sms_enabled?: boolean
  whatsapp_enabled?: boolean
  in_app_enabled?: boolean
  marketing_enabled?: boolean
  quiet_hours_start?: string | null
  quiet_hours_end?: string | null
}

export type CreateMemberInput = {
  first_name: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  avatar_url?: string | null
  date_of_birth?: string | null
  gender?: string | null
  address?: string | null
  notification_preferences?: MemberNotificationPreferencesInput
  branch_access_type?: BranchAccessType
  branch_ids?: string[]
  role_ids?: string[]
}

export type UpdateMemberInput = Partial<CreateMemberInput>

export type MemberFormValues = z.infer<typeof memberFormSchema>
export type InviteMemberFormValues = z.infer<typeof inviteMemberFormSchema>

export type InviteMemberInput = {
  email?: string
}

export type MemberRolesResult = {
  institute_id: string
  member_id: string
  member_status: MemberStatus
  is_owner: boolean
  roles: InstituteRoleWithPermissions[]
}

export type MemberAuthorizationResult = {
  institute_id: string
  member_id: string
  member_status: MemberStatus
  is_owner: boolean
  branch_access_type: BranchAccessType
  roles: InstituteRoleWithPermissions[]
  effective_permissions: string[]
  permissions: InstitutePermission[]
}

export type MemberBranchAccessResult = {
  institute_id: string
  member_id: string
  is_owner: boolean
  branch_access_type: BranchAccessType
  effective_branch_access_type: BranchAccessType
  assigned_branch_ids: string[]
  authorized_branches: BranchSummary[]
}

export type MemberLifecycleAction = "deactivate" | "reactivate" | "archive"

export type MemberStatusFilter = "non_archived" | "active" | "inactive" | "archived" | "all"
export type MemberCrmAccessFilter = "all" | "with_access" | "without_access"
export type MemberBranchAccessFilter = "all_filter" | "all" | "selected"
export type MemberInvitationFilter = "all" | MemberInvitationStatusFilter
