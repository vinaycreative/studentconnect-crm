import { instituteQueryKeys } from "@/features/institutes/keys"

import type { ListInvitationsParams, ListMembersParams } from "./types"

export const memberQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "members"),
  list: (
    instituteId: string | null | undefined,
    params?: ListMembersParams,
  ) =>
    instituteQueryKeys.scoped(instituteId, "members", "list", {
      search: params?.search ?? null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      branch_access_type: params?.branch_access_type ?? null,
      branch_id: params?.branch_id ?? null,
      role_id: params?.role_id ?? null,
      has_auth: params?.has_auth ?? null,
      invitation_status: params?.invitation_status ?? null,
      limit: params?.limit ?? null,
      offset: params?.offset ?? null,
    }),
  detail: (
    instituteId: string | null | undefined,
    memberId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "members",
      "detail",
      memberId ?? null,
    ),
  roles: (
    instituteId: string | null | undefined,
    memberId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "members",
      "roles",
      memberId ?? null,
    ),
  permissions: (
    instituteId: string | null | undefined,
    memberId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "members",
      "permissions",
      memberId ?? null,
    ),
  branches: (
    instituteId: string | null | undefined,
    memberId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "members",
      "branches",
      memberId ?? null,
    ),
  invitationsRoot: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "invitations"),
  invitationsList: (
    instituteId: string | null | undefined,
    params?: ListInvitationsParams,
  ) =>
    instituteQueryKeys.scoped(instituteId, "invitations", "list", {
      member_id: params?.member_id ?? null,
      status: params?.status ?? null,
      search: params?.search ?? null,
      limit: params?.limit ?? null,
      offset: params?.offset ?? null,
    }),
} as const
