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
  archiveRole,
  createRole,
  replaceRolePermissions,
  updateRole,
} from "../api"
import { roleQueryKeys } from "../keys"
import type {
  CreateRoleInput,
  InstituteRoleWithPermissions,
  ReplaceRolePermissionsInput,
  UpdateRoleInput,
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

/**
 * Updates cached role details, invalidates role lists, and invalidates + refetches
 * the current institute's self-authorization query before permission-dependent UI renders.
 */
export async function refreshRoleRelatedQueries(
  queryClient: QueryClient,
  instituteId: string,
  updatedRole?: InstituteRoleWithPermissions
): Promise<void> {
  if (updatedRole) {
    queryClient.setQueryData(
      roleQueryKeys.detail(instituteId, updatedRole.id),
      updatedRole
    )
  }

  const authorizationKey = instituteQueryKeys.scoped(
    instituteId,
    "me",
    "authorization"
  )

  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: roleQueryKeys.root(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: authorizationKey,
      refetchType: "none",
    }),
  ])

  await queryClient.refetchQueries({
    queryKey: authorizationKey,
    type: "active",
  })
}

export function useCreateRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateRoleInput) => {
      const instituteId = requireActiveInstituteId()
      return createRole(instituteId, input)
    },
    onSuccess: (role) =>
      refreshRoleRelatedQueries(queryClient, role.institute_id, role),
  })
}

export function useUpdateRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      roleId,
      input,
    }: {
      roleId: string
      input: UpdateRoleInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateRole(instituteId, roleId, input)
    },
    onSuccess: (role) =>
      refreshRoleRelatedQueries(queryClient, role.institute_id, role),
  })
}

export function useReplaceRolePermissions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      roleId,
      input,
    }: {
      roleId: string
      input: ReplaceRolePermissionsInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return replaceRolePermissions(instituteId, roleId, input)
    },
    onSuccess: (role) =>
      refreshRoleRelatedQueries(queryClient, role.institute_id, role),
  })
}

export function useArchiveRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (roleId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveRole(instituteId, roleId)
    },
    onSuccess: (role) =>
      refreshRoleRelatedQueries(queryClient, role.institute_id, role),
  })
}
