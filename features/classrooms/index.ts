export { ClassroomManagementView } from "./components/classroom-management-view"
export {
  ClassroomCodeBadge,
  ClassroomStatusBadge,
  CLASSROOM_BOOLEAN_AMENITY_META,
  CLASSROOM_SEATING_TYPE_LABELS,
  formatClassroomStatus,
  formatClassroomTimestamp,
  formatSeatingType,
  getClassroomAmenityHighlights,
} from "./components/classroom-status-badge"
export {
  archiveClassroom,
  createClassroom,
  deactivateClassroom,
  getClassroomDetails,
  listClassrooms,
  reactivateClassroom,
  updateClassroom,
} from "./api"
export {
  getClassroomErrorCode,
  getClassroomErrorMessage,
  isClassroomBranchError,
  isClassroomConflictError,
  isClassroomPermissionError,
  isInvalidClassroomAmenitiesError,
} from "./errors"
export { useClassroomDetails } from "./hooks/use-classroom-details"
export {
  refreshClassroomQueries,
  useArchiveClassroom,
  useCreateClassroom,
  useDeactivateClassroom,
  useReactivateClassroom,
  useUpdateClassroom,
} from "./hooks/use-classroom-mutations"
export {
  shouldRetryClassroomQuery,
  useClassroomsList,
} from "./hooks/use-classrooms"
export { classroomQueryKeys } from "./keys"
export {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveClassroomCapabilities,
  type ClassroomCapabilities,
} from "./permissions"
export {
  CLASSROOM_AMENITY_NOTES_MAX_LENGTH,
  CLASSROOM_BOOLEAN_AMENITY_KEYS,
  CLASSROOM_CAPACITY_MAX,
  CLASSROOM_CAPACITY_MIN,
  CLASSROOM_DEFAULT_PAGE_LIMIT,
  CLASSROOM_DESCRIPTION_MAX_LENGTH,
  CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH,
  CLASSROOM_EQUIPMENT_MAX_ITEMS,
  CLASSROOM_MAX_PAGE_LIMIT,
  CLASSROOM_NAME_MAX_LENGTH,
  CLASSROOM_SEARCH_MAX_LENGTH,
  CLASSROOM_SEATING_TYPES,
  CLASSROOM_STATUSES,
  areClassroomAmenitiesEqual,
  booleanToTriState,
  buildUpdateClassroomPatch,
  classroomAmenitiesFormSchema,
  classroomAmenitiesPayloadSchema,
  classroomFormSchema,
  createClassroomPayloadSchema,
  listClassroomsParamsSchema,
  toClassroomAmenitiesFormValues,
  toCreateClassroomPayload,
  triStateToBoolean,
  updateClassroomPayloadSchema,
  validateNewEquipmentItem,
} from "./schema"
export type {
  ClassroomAmenities,
  ClassroomAmenitiesFormValues,
  ClassroomBooleanAmenityKey,
  ClassroomBooleanTriState,
  ClassroomBranchSummary,
  ClassroomFormValues,
  ClassroomLifecycleAction,
  ClassroomPagination,
  ClassroomSeatingType,
  ClassroomStatus,
  ClassroomStatusFilter,
  ClassroomsListResult,
  CreateClassroomInput,
  InstituteClassroom,
  ListClassroomsParams,
  UpdateClassroomInput,
} from "./types"
