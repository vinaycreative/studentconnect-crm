export { BranchManagementView } from "./components/branch-management-view"
export {
  activateBranch,
  archiveBranch,
  createBranch,
  deactivateBranch,
  getBranchDetails,
  listBranches,
  setDefaultBranch,
  updateBranch,
} from "./api"
export {
  getBranchErrorCode,
  getBranchErrorMessage,
  isBranchPermissionError,
  isReplacementRequiredError,
} from "./errors"
export { useBranchDetails } from "./hooks/use-branch-details"
export {
  useActivateBranch,
  useArchiveBranch,
  useCreateBranch,
  useDeactivateBranch,
  useSetDefaultBranch,
  useUpdateBranch,
} from "./hooks/use-branch-mutations"
export {
  useBranchesList,
  useEligibleReplacementBranches,
} from "./hooks/use-branches"
export { branchQueryKeys } from "./keys"
export {
  BRANCH_FEATURE_KEY,
  hasAllBranchScope,
  hasBranchManagePermission,
  hasBranchReadPermission,
  isBranchWithinAuthorScope,
  resolveBranchMutationEligibility,
  type BranchCapabilities,
} from "./permissions"
export {
  BRANCH_ADDRESS_MAX_LENGTH,
  BRANCH_CITY_MAX_LENGTH,
  BRANCH_DEFAULT_PAGE_LIMIT,
  BRANCH_EMAIL_MAX_LENGTH,
  BRANCH_MAX_PAGE_LIMIT,
  BRANCH_NAME_MAX_LENGTH,
  BRANCH_POSTAL_CODE_MAX_LENGTH,
  BRANCH_STATE_MAX_LENGTH,
  BRANCH_STATUSES,
  branchFormSchema,
  toCreateBranchPayload,
  toUpdateBranchPayload,
} from "./schema"
export type {
  BranchFormValues,
  BranchLifecycleAction,
  BranchLifecycleReplacementInput,
  BranchPagination,
  BranchStatus,
  BranchStatusFilter,
  CreateBranchInput,
  InstituteBranch,
  ListBranchesParams,
  ListBranchesResult,
  UpdateBranchInput,
} from "./types"
