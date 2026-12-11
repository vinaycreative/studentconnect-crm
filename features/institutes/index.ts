export {
  createAdditionalInstituteApi,
  getOnboardingStatus,
  getSelfAuthorization,
} from "./api"
export {
  getCreateInstituteErrorMessage,
  getInstituteDiscoveryErrorMessage,
  getInstituteSwitchErrorMessage,
  getOnboardingStatusErrorMessage,
  isInstituteCreationRestrictedError,
  isInstituteQuotaExhaustedError,
  isInstituteSlugTakenError,
} from "./errors"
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
export { CreateInstituteSheet } from "./components/create-institute-sheet"
export {
  InstituteGuard,
  getInstituteInitials,
} from "./components/institute-guard"
export { InstituteScopedContent } from "./components/institute-scoped-content"
export { RouteAuthorizationGuard } from "./components/route-authorization-guard"
export {
  resolveAdditionalInstituteEligibility,
  useAdditionalInstituteEligibility,
  type AdditionalInstituteEligibility,
  type AdditionalInstituteRestrictionReason,
} from "./hooks/use-additional-institute-eligibility"
export { useAuthorization } from "./hooks/use-authorization"
export { useCreateAdditionalInstitute } from "./hooks/use-create-additional-institute"
export { useInstitute } from "./hooks/use-institute"
export { useInstituteEntitlements } from "./hooks/use-institute-entitlements"
export { useOnboardingStatus } from "./hooks/use-onboarding-status"
export { useSelfAuthorization } from "./hooks/use-self-authorization"
export { instituteQueryKeys } from "./keys"
export {
  clearInstituteContext,
  ensureInstituteLifecycleWired,
  initializeInstituteContext,
  isSelectableInstitute,
  refreshAccessibleInstitutes,
  registerInstituteStateResetter,
  switchToInstitute,
} from "./service"
export type {
  AdditionalInstituteResult,
  BranchAccessType,
  BranchSummary,
  CreateAdditionalInstituteFormValues,
  CreateAdditionalInstituteInput,
  InstituteAccessState,
  InstituteInitStatus,
  InstitutePagination,
  InstitutePermission,
  InstituteRoleWithPermissions,
  InstituteWithMembership,
  ListInstitutesParams,
  ListInstitutesResult,
  MembershipSummary,
  OnboardingStatusResult,
  SelfAuthorizationResult,
  SwitchInstituteMembership,
  SwitchInstituteOutcome,
  SwitchInstituteResult,
} from "./types"
