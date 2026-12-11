import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"
import {
  institutePermissionSchema,
  instituteRoleWithPermissionsSchema,
} from "@/features/institutes/schema"

export { institutePermissionSchema, instituteRoleWithPermissionsSchema }

export const ROLE_STATUSES = ["active", "inactive", "archived"] as const
export const roleStatusSchema = z.enum(ROLE_STATUSES)

export const ROLE_NAME_MIN_LENGTH = 2
export const ROLE_NAME_MAX_LENGTH = 80
export const ROLE_DESCRIPTION_MAX_LENGTH = 500

export const PREDEFINED_SYSTEM_KEYS = [
  "administrator",
  "receptionist",
  "accountant",
  "counselor",
  "professor",
] as const

export const permissionModuleGroupSchema = z.object({
  module: z.string(),
  permissions: z.array(institutePermissionSchema),
})

export const permissionsCatalogResultSchema = z.object({
  modules: z.array(permissionModuleGroupSchema),
  permissions: z.array(institutePermissionSchema),
})

export const permissionsCatalogResponseSchema = apiDataEnvelopeSchema(
  permissionsCatalogResultSchema
)

export const listRolesParamsSchema = z.object({
  status: roleStatusSchema.optional(),
})

export const listRolesResponseSchema = apiDataEnvelopeSchema(
  z.object({
    roles: z.array(instituteRoleWithPermissionsSchema),
  })
)

export const roleDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    role: instituteRoleWithPermissionsSchema,
  })
)

const roleNameApiSchema = z
  .string()
  .trim()
  .min(
    ROLE_NAME_MIN_LENGTH,
    `Role name must be at least ${ROLE_NAME_MIN_LENGTH} characters`
  )
  .max(
    ROLE_NAME_MAX_LENGTH,
    `Keep role name under ${ROLE_NAME_MAX_LENGTH} characters`
  )

const roleDescriptionApiSchema = z
  .string()
  .trim()
  .min(1)
  .max(
    ROLE_DESCRIPTION_MAX_LENGTH,
    `Keep description under ${ROLE_DESCRIPTION_MAX_LENGTH} characters`
  )
  .nullable()

const permissionIdArraySchema = z.array(z.string().uuid())

export const createRolePayloadSchema = z
  .object({
    name: roleNameApiSchema,
    description: roleDescriptionApiSchema.optional(),
    permission_ids: permissionIdArraySchema.optional(),
  })
  .strict()

export const updateRolePayloadSchema = z
  .object({
    name: roleNameApiSchema.optional(),
    description: roleDescriptionApiSchema.optional(),
    permission_ids: permissionIdArraySchema.optional(),
    status: roleStatusSchema.optional(),
  })
  .strict()
  .refine((payload) => Object.keys(payload).length > 0, {
    message: "At least one field must be updated",
  })

export const replaceRolePermissionsPayloadSchema = z
  .object({
    permission_ids: permissionIdArraySchema,
  })
  .strict()

export const roleFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(
      ROLE_NAME_MIN_LENGTH,
      `Role name must be at least ${ROLE_NAME_MIN_LENGTH} characters`
    )
    .max(
      ROLE_NAME_MAX_LENGTH,
      `Keep role name under ${ROLE_NAME_MAX_LENGTH} characters`
    ),
  description: z
    .string()
    .trim()
    .max(
      ROLE_DESCRIPTION_MAX_LENGTH,
      `Keep description under ${ROLE_DESCRIPTION_MAX_LENGTH} characters`
    ),
  status: z.enum(["active", "inactive"]),
  permission_ids: permissionIdArraySchema,
})

export type RoleFormSchemaValues = z.infer<typeof roleFormSchema>

function normalizeOptionalDescription(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function deduplicateIds(ids: readonly string[]): string[] {
  return Array.from(new Set(ids))
}

function haveSamePermissionSet(
  nextIds: readonly string[],
  prevIds: readonly string[]
): boolean {
  const nextSet = new Set(nextIds)
  const prevSet = new Set(prevIds)
  if (nextSet.size !== prevSet.size) {
    return false
  }
  for (const id of nextSet) {
    if (!prevSet.has(id)) {
      return false
    }
  }
  return true
}

export function toCreateRolePayload(values: RoleFormSchemaValues) {
  const candidate: Record<string, unknown> = {
    name: values.name.trim(),
    permission_ids: deduplicateIds(values.permission_ids),
  }

  const description = normalizeOptionalDescription(values.description)
  if (description !== null) {
    candidate.description = description
  }

  return createRolePayloadSchema.parse(candidate)
}

export type RoleUpdatePlan =
  | { kind: "none" }
  | {
      kind: "permissions_only"
      payload: z.infer<typeof replaceRolePermissionsPayloadSchema>
    }
  | {
      kind: "patch"
      payload: z.infer<typeof updateRolePayloadSchema>
    }

export function toUpdateRolePlan(
  values: RoleFormSchemaValues,
  initial: z.infer<typeof instituteRoleWithPermissionsSchema>,
  options?: { permissionsOnly?: boolean }
): RoleUpdatePlan {
  const nextPermissionIds = deduplicateIds(values.permission_ids)
  const prevPermissionIds = initial.permissions.map((perm) => perm.id)
  const permissionsChanged = !haveSamePermissionSet(
    nextPermissionIds,
    prevPermissionIds
  )

  if (options?.permissionsOnly) {
    if (!permissionsChanged) {
      return { kind: "none" }
    }
    return {
      kind: "permissions_only",
      payload: replaceRolePermissionsPayloadSchema.parse({
        permission_ids: nextPermissionIds,
      }),
    }
  }

  const patch: Record<string, unknown> = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const nextDescription = normalizeOptionalDescription(values.description)
  const prevDescription = initial.description
    ? initial.description.trim() || null
    : null
  if (nextDescription !== prevDescription) {
    patch.description = nextDescription
  }

  if (
    initial.status !== "archived" &&
    values.status !== initial.status
  ) {
    patch.status = values.status
  }

  if (Object.keys(patch).length === 0) {
    if (!permissionsChanged) {
      return { kind: "none" }
    }
    return {
      kind: "permissions_only",
      payload: replaceRolePermissionsPayloadSchema.parse({
        permission_ids: nextPermissionIds,
      }),
    }
  }

  if (permissionsChanged) {
    patch.permission_ids = nextPermissionIds
  }

  return {
    kind: "patch",
    payload: updateRolePayloadSchema.parse(patch),
  }
}
