export {
  CourseDetailsSheet,
  type CourseDetailsTab,
} from "./components/course-details-sheet"
export { CourseFormSheet } from "./components/course-form-sheet"
export { CourseLifecycleDialog } from "./components/course-lifecycle-dialog"
export { CourseManagementView } from "./components/course-management-view"
export {
  CourseAvailabilityBadge,
  CourseCodeBadge,
  CourseStatusBadge,
  formatCourseDuration,
  formatCourseFee,
  formatCourseStatus,
  formatCourseTimestamp,
} from "./components/course-status-badge"
export {
  getCourseErrorCode,
  getCourseErrorMessage,
  isCourseBranchesRequiredError,
  isCourseConflictError,
  isCourseEntitlementDisabledError,
  isCourseNotAvailableAtBranchError,
  isCoursePermissionError,
} from "./errors"
export {
  useCourseBranches,
  useCourseDetails,
  useCourseSubjects,
} from "./hooks/use-course-details"
export {
  refreshCourseQueries,
  useArchiveCourse,
  useAssignCourseSubject,
  useCreateCourse,
  useDeactivateCourse,
  useReactivateCourse,
  useRemoveCourseSubject,
  useReorderCourseSubjects,
  useSetCourseBranchPricing,
  useSetCourseBranches,
  useUpdateCourse,
} from "./hooks/use-course-mutations"
export { shouldRetryCourseQuery, useCoursesList } from "./hooks/use-courses"
export { courseQueryKeys } from "./keys"
export {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveCourseCapabilities,
  type CourseCapabilities,
} from "./permissions"
export {
  COURSE_BRANCH_AVAILABILITY_TYPES,
  COURSE_DEFAULT_PAGE_LIMIT,
  COURSE_DESCRIPTION_MAX_LENGTH,
  COURSE_DURATION_UNITS,
  COURSE_MAX_PAGE_LIMIT,
  COURSE_NAME_MAX_LENGTH,
  COURSE_SEARCH_MAX_LENGTH,
  COURSE_STATUSES,
  academicCourseDetailSchema,
  academicCourseSchema,
  academicCourseStatusSchema,
  assignCourseSubjectPayloadSchema,
  buildUpdateCoursePatch,
  courseBranchAvailabilitySchema,
  courseBranchAvailabilityTypeSchema,
  courseBranchPricingSchema,
  courseDurationUnitSchema,
  courseFormSchema,
  courseSubjectItemSchema,
  createCoursePayloadSchema,
  listCoursesParamsSchema,
  normalizeFeeStringForComparison,
  parseFeeInputValue,
  reorderCourseSubjectsPayloadSchema,
  setCourseBranchPricingPayloadSchema,
  setCourseBranchesPayloadSchema,
  toCreateCoursePayload,
  updateCoursePayloadSchema,
} from "./schema"
export type {
  AcademicCourse,
  AcademicCourseDetail,
  AssignCourseSubjectInput,
  AssignCourseSubjectResponse,
  CourseAvailabilityFilter,
  CourseBranchAvailability,
  CourseBranchAvailabilityType,
  CourseBranchInput,
  CourseBranchPricing,
  CourseBranchesResponse,
  CourseDurationUnit,
  CourseFormValues,
  CourseLifecycleAction,
  CoursePagination,
  CourseStatus,
  CourseStatusFilter,
  CourseSubjectInput,
  CourseSubjectItem,
  CourseSubjectsResponse,
  CoursesListResult,
  CreateCourseInput,
  ListCoursesParams,
  RemoveCourseSubjectResponse,
  ReorderCourseSubjectsInput,
  SetCourseBranchPricingInput,
  SetCourseBranchesInput,
  UpdateCourseInput,
} from "./types"
