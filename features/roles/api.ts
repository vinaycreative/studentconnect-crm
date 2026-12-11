import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  createRolePayloadSchema,
  listRolesParamsSchema,
  listRolesResponseSchema,
  permissionsCatalogResponseSchema,
  replaceRolePermissionsPayloadSchema,
  roleDetailResponseSchema,
  updateRolePayloadSchema,
} from "./schema"
import type {
  CreateRoleInput,
  InstituteRoleWithPermissions,
  ListRolesParams,
  PermissionsCatalogResult,
  ReplaceRolePermissionsInput,
  UpdateRoleInput,
} from "./types"

const uuidSchema = z.string().uuid()

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" }
    )
  }
}

export async function getPermissionsCatalog(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<PermissionsCatalogResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/permissions`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return permissionsCatalogResponseSchema.parse(data).data
}

export async function listRoles(
  instituteId: string,
  params?: ListRolesParams,
  options?: { signal?: AbortSignal }
): Promise<InstituteRoleWithPermissions[]> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedParams = params
    ? listRolesParamsSchema.parse(params)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/roles`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return listRolesResponseSchema.parse(data).data.roles
}

export async function getRoleDetails(
  instituteId: string,
  roleId: string,
  options?: { signal?: AbortSignal }
): Promise<InstituteRoleWithPermissions> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedRoleId = uuidSchema.parse(roleId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/roles/${validatedRoleId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return roleDetailResponseSchema.parse(data).data.role
}

export async function createRole(
  instituteId: string,
  input: CreateRoleInput
): Promise<InstituteRoleWithPermissions> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createRolePayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/roles`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return roleDetailResponseSchema.parse(data).data.role
}

export async function updateRole(
  instituteId: string,
  roleId: string,
  input: UpdateRoleInput
): Promise<InstituteRoleWithPermissions> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedRoleId = uuidSchema.parse(roleId)
  const payload = updateRolePayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/roles/${validatedRoleId}`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return roleDetailResponseSchema.parse(data).data.role
}

export async function replaceRolePermissions(
  instituteId: string,
  roleId: string,
  input: ReplaceRolePermissionsInput
): Promise<InstituteRoleWithPermissions> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedRoleId = uuidSchema.parse(roleId)
  const payload = replaceRolePermissionsPayloadSchema.parse(input)

  const { data } = await http.put(
    `/institutes/${validatedInstituteId}/roles/${validatedRoleId}/permissions`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return roleDetailResponseSchema.parse(data).data.role
}

export async function archiveRole(
  instituteId: string,
  roleId: string
): Promise<InstituteRoleWithPermissions> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedRoleId = uuidSchema.parse(roleId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/roles/${validatedRoleId}/archive`,
    undefined,
    {
      instituteId: validatedInstituteId,
    }
  )

  return roleDetailResponseSchema.parse(data).data.role
}
