import type { z } from "zod"

import type {
  createRolePayloadSchema,
  institutePermissionSchema,
  instituteRoleWithPermissionsSchema,
  listRolesParamsSchema,
  permissionModuleGroupSchema,
  permissionsCatalogResultSchema,
  replaceRolePermissionsPayloadSchema,
  roleFormSchema,
  roleStatusSchema,
  RoleUpdatePlan,
  updateRolePayloadSchema,
} from "./schema"

export type RoleStatus = z.infer<typeof roleStatusSchema>
export type RoleStatusFilter = "all" | RoleStatus
export type InstitutePermission = z.infer<typeof institutePermissionSchema>
export type InstituteRoleWithPermissions = z.infer<
  typeof instituteRoleWithPermissionsSchema
>
export type PermissionModuleGroup = z.infer<typeof permissionModuleGroupSchema>
export type PermissionsCatalogResult = z.infer<
  typeof permissionsCatalogResultSchema
>
export type ListRolesParams = z.infer<typeof listRolesParamsSchema>
export type CreateRoleInput = z.infer<typeof createRolePayloadSchema>
export type UpdateRoleInput = z.infer<typeof updateRolePayloadSchema>
export type ReplaceRolePermissionsInput = z.infer<
  typeof replaceRolePermissionsPayloadSchema
>
export type RoleFormValues = z.infer<typeof roleFormSchema>
export type { RoleUpdatePlan }
