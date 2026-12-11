import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  assignMemberRolePayloadSchema,
  createMemberPayloadSchema,
  invitationDetailResponseSchema,
  invitationsListResponseSchema,
  inviteMemberPayloadSchema,
  listInvitationsParamsSchema,
  listMembersParamsSchema,
  memberAuthorizationResponseSchema,
  memberBranchAccessResponseSchema,
  memberDetailResponseSchema,
  memberRolesResponseSchema,
  membersListResponseSchema,
  replaceMemberBranchesPayloadSchema,
  replaceMemberRolesPayloadSchema,
  updateMemberPayloadSchema,
} from "./schema"
import type {
  CreateMemberInput,
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InvitationsListResult,
  InviteMemberInput,
  ListInvitationsParams,
  ListMembersParams,
  MemberAuthorizationResult,
  MemberBranchAccessResult,
  MemberRolesResult,
  MembersListResult,
  UpdateMemberInput,
} from "./types"

const uuidSchema = z.string().uuid()

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" },
    )
  }
}

export async function listMembers(
  instituteId: string,
  params?: ListMembersParams,
  options?: { signal?: AbortSignal },
): Promise<MembersListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const sanitizedParams = params
    ? {
        ...params,
        search:
          params.search && params.search.trim().length > 0
            ? params.search.trim()
            : undefined,
      }
    : undefined

  const validatedParams = sanitizedParams
    ? listMembersParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/members`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return membersListResponseSchema.parse(data)
}

export async function getMemberDetails(
  instituteId: string,
  memberId: string,
  options?: { signal?: AbortSignal },
): Promise<InstituteMemberDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return memberDetailResponseSchema.parse(data).data.member
}

export async function createMember(
  instituteId: string,
  input: CreateMemberInput,
): Promise<InstituteMemberDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createMemberPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/members`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return memberDetailResponseSchema.parse(data).data.member
}

export async function updateMember(
  instituteId: string,
  memberId: string,
  input: UpdateMemberInput,
): Promise<InstituteMemberDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)
  const payload = updateMemberPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return memberDetailResponseSchema.parse(data).data.member
}

export async function deactivateMember(
  instituteId: string,
  memberId: string,
): Promise<InstituteMemberDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/deactivate`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return memberDetailResponseSchema.parse(data).data.member
}

export async function reactivateMember(
  instituteId: string,
  memberId: string,
): Promise<InstituteMemberDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/reactivate`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return memberDetailResponseSchema.parse(data).data.member
}

export async function archiveMember(
  instituteId: string,
  memberId: string,
): Promise<InstituteMemberDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/archive`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return memberDetailResponseSchema.parse(data).data.member
}

export async function listInvitations(
  instituteId: string,
  params?: ListInvitationsParams,
  options?: { signal?: AbortSignal },
): Promise<InvitationsListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const sanitizedParams = params
    ? {
        ...params,
        search:
          params.search && params.search.trim().length > 0
            ? params.search.trim()
            : undefined,
      }
    : undefined

  const validatedParams = sanitizedParams
    ? listInvitationsParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/invitations`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return invitationsListResponseSchema.parse(data)
}

export async function inviteMember(
  instituteId: string,
  memberId: string,
  input: InviteMemberInput = {},
): Promise<InstituteMemberInvitation> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)
  const payload = inviteMemberPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/invite`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return invitationDetailResponseSchema.parse(data).data.invitation
}

export async function resendInvitation(
  instituteId: string,
  invitationId: string,
): Promise<InstituteMemberInvitation> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedInvitationId = uuidSchema.parse(invitationId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/invitations/${validatedInvitationId}/resend`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return invitationDetailResponseSchema.parse(data).data.invitation
}

export async function revokeInvitation(
  instituteId: string,
  invitationId: string,
): Promise<InstituteMemberInvitation> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedInvitationId = uuidSchema.parse(invitationId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/invitations/${validatedInvitationId}/revoke`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return invitationDetailResponseSchema.parse(data).data.invitation
}

// ---------------------------------------------------------------------------
// Member Roles, Permissions, and Branch Access (docs/api/permissions.md §6–7)
// ---------------------------------------------------------------------------

export async function getMemberRoles(
  instituteId: string,
  memberId: string,
  options?: { signal?: AbortSignal },
): Promise<MemberRolesResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/roles`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return memberRolesResponseSchema.parse(data).data
}

export async function getMemberPermissions(
  instituteId: string,
  memberId: string,
  options?: { signal?: AbortSignal },
): Promise<MemberAuthorizationResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/permissions`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return memberAuthorizationResponseSchema.parse(data).data
}

export async function replaceMemberRoles(
  instituteId: string,
  memberId: string,
  roleIds: string[],
): Promise<MemberAuthorizationResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)
  const payload = replaceMemberRolesPayloadSchema.parse({ role_ids: roleIds })

  const { data } = await http.put(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/roles`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return memberAuthorizationResponseSchema.parse(data).data
}

export async function assignMemberRole(
  instituteId: string,
  memberId: string,
  roleId: string,
): Promise<MemberAuthorizationResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)
  const payload = assignMemberRolePayloadSchema.parse({ role_id: roleId })

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/roles`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return memberAuthorizationResponseSchema.parse(data).data
}

export async function revokeMemberRole(
  instituteId: string,
  memberId: string,
  roleId: string,
): Promise<MemberAuthorizationResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)
  const validatedRoleId = uuidSchema.parse(roleId)

  const { data } = await http.delete(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/roles/${validatedRoleId}`,
    { instituteId: validatedInstituteId },
  )

  return memberAuthorizationResponseSchema.parse(data).data
}

export async function getMemberBranchAccess(
  instituteId: string,
  memberId: string,
  options?: { signal?: AbortSignal },
): Promise<MemberBranchAccessResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/branches`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return memberBranchAccessResponseSchema.parse(data).data
}

export async function replaceMemberBranchAccess(
  instituteId: string,
  memberId: string,
  input: { branch_access_type: "all" | "selected"; branch_ids: string[] },
): Promise<MemberBranchAccessResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedMemberId = uuidSchema.parse(memberId)
  const payload = replaceMemberBranchesPayloadSchema.parse({
    branch_access_type: input.branch_access_type,
    branch_ids: input.branch_access_type === "all" ? [] : input.branch_ids,
  })

  const { data } = await http.put(
    `/institutes/${validatedInstituteId}/members/${validatedMemberId}/branches`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return memberBranchAccessResponseSchema.parse(data).data
}
