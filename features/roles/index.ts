export {
  archiveRole,
  createRole,
  getPermissionsCatalog,
  getRoleDetails,
  listRoles,
  replaceRolePermissions,
  updateRole,
} from "./api"
export { RoleManagementView } from "./components/role-management-view"
export {
  getRoleErrorCode,
  getRoleErrorMessage,
  isRolePermissionError,
} from "./errors"
export { usePermissionsCatalog } from "./hooks/use-permissions-catalog"
export { useRoleDetails } from "./hooks/use-role-details"
export {
  refreshRoleRelatedQueries,
  useArchiveRole,
  useCreateRole,
  useReplaceRolePermissions,
  useUpdateRole,
} from "./hooks/use-role-mutations"
export { useRolesList } from "./hooks/use-roles"
export { roleQueryKeys } from "./keys"
export {
  hasRolesManagePermission,
  hasRolesReadPermission,
  isAdministratorRole,
  isPredefinedRole,
  resolveRoleCapabilities,
  type RoleCapabilities,
} from "./permissions"
export {
  PREDEFINED_SYSTEM_KEYS,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
  ROLE_NAME_MIN_LENGTH,
  ROLE_STATUSES,
  createRolePayloadSchema,
  listRolesParamsSchema,
  permissionsCatalogResultSchema,
  replaceRolePermissionsPayloadSchema,
  roleFormSchema,
  toCreateRolePayload,
  toUpdateRolePlan,
  updateRolePayloadSchema,
} from "./schema"
export type {
  CreateRoleInput,
  InstitutePermission,
  InstituteRoleWithPermissions,
  ListRolesParams,
  PermissionModuleGroup,
  PermissionsCatalogResult,
  ReplaceRolePermissionsInput,
  RoleFormValues,
  RoleStatus,
  RoleStatusFilter,
  RoleUpdatePlan,
  UpdateRoleInput,
} from "./types"
