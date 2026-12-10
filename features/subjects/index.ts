export { SubjectManagementView } from "./components/subject-management-view"
export {
  SubjectSelector,
  type SubjectSelectorProps,
} from "./components/subject-selector"
export {
  SubjectCodeBadge,
  SubjectStatusBadge,
  formatSubjectStatus,
  formatSubjectTimestamp,
} from "./components/subject-status-badge"
export {
  useSubjectsList,
  shouldRetrySubjectQuery,
} from "./hooks/use-subjects"
export { useSubjectDetails } from "./hooks/use-subject-details"
export {
  refreshSubjectQueries,
  useArchiveSubject,
  useCreateSubject,
  useDeactivateSubject,
  useReactivateSubject,
  useUpdateSubject,
} from "./hooks/use-subject-mutations"
export {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveSubjectCapabilities,
  type SubjectCapabilities,
} from "./permissions"
export {
  getSubjectErrorCode,
  getSubjectErrorMessage,
  isSubjectConflictError,
  isSubjectPermissionError,
} from "./errors"
export { subjectQueryKeys } from "./keys"
export {
  SUBJECT_DEFAULT_PAGE_LIMIT,
  SUBJECT_DESCRIPTION_MAX_LENGTH,
  SUBJECT_MAX_PAGE_LIMIT,
  SUBJECT_NAME_MAX_LENGTH,
  SUBJECT_SEARCH_MAX_LENGTH,
  SUBJECT_STATUSES,
  academicSubjectSchema,
  academicSubjectStatusSchema,
  buildUpdateSubjectPatch,
  createSubjectPayloadSchema,
  listSubjectsParamsSchema,
  subjectFormSchema,
  toCreateSubjectPayload,
  updateSubjectPayloadSchema,
} from "./schema"
export type {
  AcademicSubject,
  AcademicSubjectStatus,
  CreateSubjectInput,
  ListSubjectsParams,
  SubjectFormValues,
  SubjectLifecycleAction,
  SubjectPagination,
  SubjectStatusFilter,
  SubjectsListResult,
  UpdateSubjectInput,
} from "./types"
