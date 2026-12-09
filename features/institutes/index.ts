export { getSelfAuthorization } from "./api"
export {
  canAccessRequirement,
  createAuthorizationHelpers,
  getAuthorizedBranchIds,
  getAuthorizedBranches,
  hasAllBranchAccess,
  hasAllPermissions,
  hasAnyPermission,
  hasBranchAccess,
  hasPermission,
  isOwner,
  type AccessRequirement,
  type AuthorizationHelpers,
} from "./authorization"
export {
  InstituteGuard,
  getInstituteInitials,
} from "./components/institute-guard"
export { InstituteScopedContent } from "./components/institute-scoped-content"
export { RouteAuthorizationGuard } from "./components/route-authorization-guard"
export { useAuthorization } from "./hooks/use-authorization"
export { useInstitute } from "./hooks/use-institute"
export { useInstituteEntitlements } from "./hooks/use-institute-entitlements"
export { useSelfAuthorization } from "./hooks/use-self-authorization"
export { instituteQueryKeys } from "./keys"
export {
  clearInstituteContext,
  ensureInstituteLifecycleWired,
  initializeInstituteContext,
  isSelectableInstitute,
  registerInstituteStateResetter,
  switchToInstitute,
} from "./service"
export type {
  BranchAccessType,
  BranchSummary,
  InstituteAccessState,
  InstituteInitStatus,
  InstitutePagination,
  InstitutePermission,
  InstituteRoleWithPermissions,
  InstituteWithMembership,
  ListInstitutesParams,
  ListInstitutesResult,
  MembershipSummary,
  SelfAuthorizationResult,
  SwitchInstituteMembership,
  SwitchInstituteOutcome,
  SwitchInstituteResult,
} from "./types"
