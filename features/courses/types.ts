import type { z } from "zod"

import type {
  academicCourseDetailSchema,
  academicCourseSchema,
  academicCourseStatusSchema,
  assignCourseSubjectPayloadSchema,
  assignCourseSubjectResponseSchema,
  courseBranchAvailabilitySchema,
  courseBranchAvailabilityTypeSchema,
  courseBranchInputSchema,
  courseBranchPricingSchema,
  courseBranchesResponseDataSchema,
  courseDurationUnitSchema,
  courseFormSchema,
  coursePaginationSchema,
  courseSubjectInputSchema,
  courseSubjectItemSchema,
  courseSubjectsResponseDataSchema,
  coursesListResponseSchema,
  createCoursePayloadSchema,
  listCoursesParamsSchema,
  removeCourseSubjectResponseSchema,
  reorderCourseSubjectsPayloadSchema,
  setCourseBranchPricingPayloadSchema,
  setCourseBranchesPayloadSchema,
  updateCoursePayloadSchema,
} from "./schema"

export type CourseStatus = z.infer<typeof academicCourseStatusSchema>

export type CourseDurationUnit = z.infer<typeof courseDurationUnitSchema>

export type CourseBranchAvailabilityType = z.infer<
  typeof courseBranchAvailabilityTypeSchema
>

export type CourseBranchPricing = z.infer<typeof courseBranchPricingSchema>

export type CourseBranchAvailability = z.infer<
  typeof courseBranchAvailabilitySchema
>

export type CourseSubjectItem = z.infer<typeof courseSubjectItemSchema>

export type AcademicCourse = z.infer<typeof academicCourseSchema>

export type AcademicCourseDetail = z.infer<typeof academicCourseDetailSchema>

export type CourseBranchesResponse = z.infer<
  typeof courseBranchesResponseDataSchema
>

export type CourseSubjectsResponse = z.infer<
  typeof courseSubjectsResponseDataSchema
>

export type AssignCourseSubjectResponse = z.infer<
  typeof assignCourseSubjectResponseSchema
>["data"]

export type RemoveCourseSubjectResponse = z.infer<
  typeof removeCourseSubjectResponseSchema
>["data"]

export type CoursePagination = z.infer<typeof coursePaginationSchema>

export type CoursesListResult = z.infer<typeof coursesListResponseSchema>

export type ListCoursesParams = z.infer<typeof listCoursesParamsSchema>

export type CourseBranchInput = z.infer<typeof courseBranchInputSchema>

export type CourseSubjectInput = z.infer<typeof courseSubjectInputSchema>

export type CreateCourseInput = z.infer<typeof createCoursePayloadSchema>

export type UpdateCourseInput = z.infer<typeof updateCoursePayloadSchema>

export type SetCourseBranchesInput = z.infer<
  typeof setCourseBranchesPayloadSchema
>

export type SetCourseBranchPricingInput = z.infer<
  typeof setCourseBranchPricingPayloadSchema
>

export type AssignCourseSubjectInput = z.infer<
  typeof assignCourseSubjectPayloadSchema
>

export type ReorderCourseSubjectsInput = z.infer<
  typeof reorderCourseSubjectsPayloadSchema
>

export type CourseFormValues = z.infer<typeof courseFormSchema>

export type CourseStatusFilter =
  | "non_archived"
  | "active"
  | "inactive"
  | "archived"
  | "all"

export type CourseAvailabilityFilter = "all_modes" | "all" | "selected"

export type CourseLifecycleAction = "deactivate" | "reactivate" | "archive"
