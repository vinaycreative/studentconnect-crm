export { ProfessorManagementView } from "./components/professor-management-view"
export {
  LinkedEmployeeBadge,
  ProfessorStatusBadge,
  formatProfessorExperienceDisplay,
} from "./components/professor-status-badge"
export {
  archiveProfessor,
  assignProfessorSubject,
  createProfessor,
  deactivateProfessor,
  getProfessorDetails,
  getProfessorSubjects,
  listProfessorSubjects,
  listProfessors,
  reactivateProfessor,
  removeProfessorSubject,
  updateProfessor,
} from "./api"
export {
  getProfessorErrorCode,
  getProfessorErrorMessage,
  getProfessorExpertiseErrorMessage,
  isProfessorPermissionError,
} from "./errors"
export { useProfessorDetails } from "./hooks/use-professor-details"
export {
  useProfessorSubjectMappings,
  useProfessorSubjects,
} from "./hooks/use-professor-expertise"
export {
  refreshProfessorExpertiseQueries,
  refreshProfessorRelatedQueries,
  useArchiveProfessor,
  useAssignProfessorSubject,
  useCreateProfessor,
  useDeactivateProfessor,
  useReactivateProfessor,
  useRemoveProfessorSubject,
  useUpdateProfessor,
} from "./hooks/use-professor-mutations"
export {
  shouldRetryProfessorQuery,
  useProfessorsList,
} from "./hooks/use-professors"
export { professorQueryKeys } from "./keys"
export {
  ACADEMIC_ENABLED_FEATURE_KEY,
  PROFESSOR_FEATURE_KEY,
  resolveProfessorCapabilities,
  type ProfessorCapabilities,
} from "./permissions"
export * from "./schema"
export type * from "./types"
