"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { instituteQueryKeys } from "@/features/institutes/keys"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  archiveMember,
  assignMemberRole,
  createMember,
  deactivateMember,
  inviteMember,
  reactivateMember,
  replaceMemberBranchAccess,
  replaceMemberRoles,
  resendInvitation,
  revokeInvitation,
  revokeMemberRole,
  updateMember,
} from "../api"
import { memberQueryKeys } from "../keys"
import type {
  CreateMemberInput,
  InstituteMemberDetail,
  InviteMemberInput,
  UpdateMemberInput,
} from "../types"

function requireActiveInstituteId(): string {
  const state = useInstituteStore.getState()
  if (state.isSwitching) {
    throw new HttpError("Institute context is transitioning. Try again.", {
      code: "INSTITUTE_CONTEXT_TRANSITIONING",
    })
  }
  if (!state.activeInstituteId) {
    throw new HttpError("An active institute must be selected.", {
      code: "INSTITUTE_CONTEXT_MISSING",
    })
  }
  return state.activeInstituteId
}

export async function refreshMemberRelatedQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: {
    updatedMember?: InstituteMemberDetail
    includeInvitations?: boolean
    refreshAuthorization?: boolean
  },
): Promise<void> {
  if (options?.updatedMember) {
    queryClient.setQueryData(
      memberQueryKeys.detail(instituteId, options.updatedMember.id),
      options.updatedMember,
    )
  }

  const invalidations: Array<Promise<void>> = [
    queryClient.invalidateQueries({
      queryKey: memberQueryKeys.root(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: instituteQueryKeys.scoped(instituteId, "employees"),
    }),
    queryClient.invalidateQueries({
      queryKey: instituteQueryKeys.scoped(instituteId, "professors"),
    }),
  ]

  if (options?.includeInvitations) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: memberQueryKeys.invitationsRoot(instituteId),
      }),
    )
  }

  const authorizationKey = instituteQueryKeys.scoped(
    instituteId,
    "me",
    "authorization",
  )

  if (options?.refreshAuthorization) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: authorizationKey,
        refetchType: "none",
      }),
    )
  }

  await Promise.all(invalidations)

  if (options?.refreshAuthorization) {
    await queryClient.refetchQueries({
      queryKey: authorizationKey,
      type: "active",
    })
  }
}

export function useCreateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateMemberInput) => {
      const instituteId = requireActiveInstituteId()
      return createMember(instituteId, input)
    },
    onSuccess: (member) =>
      refreshMemberRelatedQueries(queryClient, member.institute_id, {
        updatedMember: member,
      }),
  })
}

export function useUpdateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      memberId,
      input,
    }: {
      memberId: string
      input: UpdateMemberInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateMember(instituteId, memberId, input)
    },
    onSuccess: (member) =>
      refreshMemberRelatedQueries(queryClient, member.institute_id, {
        updatedMember: member,
        refreshAuthorization: true,
      }),
  })
}

export function useDeactivateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (memberId: string) => {
      const instituteId = requireActiveInstituteId()
      return deactivateMember(instituteId, memberId)
    },
    onSuccess: (member) =>
      refreshMemberRelatedQueries(queryClient, member.institute_id, {
        updatedMember: member,
        includeInvitations: true,
        refreshAuthorization: true,
      }),
  })
}

export function useReactivateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (memberId: string) => {
      const instituteId = requireActiveInstituteId()
      return reactivateMember(instituteId, memberId)
    },
    onSuccess: (member) =>
      refreshMemberRelatedQueries(queryClient, member.institute_id, {
        updatedMember: member,
        includeInvitations: true,
        refreshAuthorization: true,
      }),
  })
}

export function useArchiveMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (memberId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveMember(instituteId, memberId)
    },
    onSuccess: (member) =>
      refreshMemberRelatedQueries(queryClient, member.institute_id, {
        updatedMember: member,
        includeInvitations: true,
        refreshAuthorization: true,
      }),
  })
}

export function useReplaceMemberRoles() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      memberId,
      roleIds,
    }: {
      memberId: string
      roleIds: string[]
    }) => {
      const instituteId = requireActiveInstituteId()
      return replaceMemberRoles(instituteId, memberId, roleIds)
    },
    onSuccess: (result) =>
      refreshMemberRelatedQueries(queryClient, result.institute_id, {
        refreshAuthorization: true,
      }),
  })
}

export function useAssignMemberRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      memberId,
      roleId,
    }: {
      memberId: string
      roleId: string
    }) => {
      const instituteId = requireActiveInstituteId()
      return assignMemberRole(instituteId, memberId, roleId)
    },
    onSuccess: (result) =>
      refreshMemberRelatedQueries(queryClient, result.institute_id, {
        refreshAuthorization: true,
      }),
  })
}

export function useRevokeMemberRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      memberId,
      roleId,
    }: {
      memberId: string
      roleId: string
    }) => {
      const instituteId = requireActiveInstituteId()
      return revokeMemberRole(instituteId, memberId, roleId)
    },
    onSuccess: (result) =>
      refreshMemberRelatedQueries(queryClient, result.institute_id, {
        refreshAuthorization: true,
      }),
  })
}

export function useReplaceMemberBranchAccess() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      memberId,
      branch_access_type,
      branch_ids,
    }: {
      memberId: string
      branch_access_type: "all" | "selected"
      branch_ids: string[]
    }) => {
      const instituteId = requireActiveInstituteId()
      return replaceMemberBranchAccess(instituteId, memberId, {
        branch_access_type,
        branch_ids,
      })
    },
    onSuccess: (result) =>
      refreshMemberRelatedQueries(queryClient, result.institute_id, {
        refreshAuthorization: true,
      }),
  })
}

export function useInviteMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      memberId,
      input,
    }: {
      memberId: string
      input?: InviteMemberInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return inviteMember(instituteId, memberId, input)
    },
    onSuccess: (invitation) =>
      refreshMemberRelatedQueries(queryClient, invitation.institute_id, {
        includeInvitations: true,
      }),
    onError: () => {
      const instituteId = useInstituteStore.getState().activeInstituteId
      if (instituteId) {
        void refreshMemberRelatedQueries(queryClient, instituteId, {
          includeInvitations: true,
        })
      }
    },
  })
}

export function useResendInvitation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (invitationId: string) => {
      const instituteId = requireActiveInstituteId()
      return resendInvitation(instituteId, invitationId)
    },
    onSuccess: (invitation) =>
      refreshMemberRelatedQueries(queryClient, invitation.institute_id, {
        includeInvitations: true,
      }),
    onError: () => {
      const instituteId = useInstituteStore.getState().activeInstituteId
      if (instituteId) {
        void refreshMemberRelatedQueries(queryClient, instituteId, {
          includeInvitations: true,
        })
      }
    },
  })
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (invitationId: string) => {
      const instituteId = requireActiveInstituteId()
      return revokeInvitation(instituteId, invitationId)
    },
    onSuccess: (invitation) =>
      refreshMemberRelatedQueries(queryClient, invitation.institute_id, {
        includeInvitations: true,
      }),
  })
}
