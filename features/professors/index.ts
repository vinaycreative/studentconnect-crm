export { ProfessorManagementView } from "./components/professor-management-view"
export {
  LinkedEmployeeBadge,
  ProfessorStatusBadge,
  formatProfessorExperienceDisplay,
} from "./components/professor-status-badge"
export {
  archiveProfessor,
  createProfessor,
  deactivateProfessor,
  getProfessorDetails,
  listProfessors,
  reactivateProfessor,
  updateProfessor,
} from "./api"
export {
  getProfessorErrorCode,
  getProfessorErrorMessage,
  isProfessorPermissionError,
} from "./errors"
export { useProfessorDetails } from "./hooks/use-professor-details"
export {
  refreshProfessorRelatedQueries,
  useArchiveProfessor,
  useCreateProfessor,
  useDeactivateProfessor,
  useReactivateProfessor,
  useUpdateProfessor,
} from "./hooks/use-professor-mutations"
export {
  shouldRetryProfessorQuery,
  useProfessorsList,
} from "./hooks/use-professors"
export { professorQueryKeys } from "./keys"
export {
  PROFESSOR_FEATURE_KEY,
  resolveProfessorCapabilities,
  type ProfessorCapabilities,
} from "./permissions"
export * from "./schema"
export type * from "./types"
