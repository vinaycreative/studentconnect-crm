import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  assignCourseSubjectPayloadSchema,
  assignCourseSubjectResponseSchema,
  courseBranchPricingUpdateResponseSchema,
  courseBranchesResponseSchema,
  courseDetailResponseSchema,
  courseSubjectsResponseSchema,
  coursesListResponseSchema,
  createCoursePayloadSchema,
  listCoursesParamsSchema,
  removeCourseSubjectResponseSchema,
  reorderCourseSubjectsPayloadSchema,
  setCourseBranchPricingPayloadSchema,
  setCourseBranchesPayloadSchema,
  updateCoursePayloadSchema,
} from "./schema"
import type {
  AcademicCourseDetail,
  AssignCourseSubjectInput,
  AssignCourseSubjectResponse,
  CourseBranchAvailability,
  CourseBranchesResponse,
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

const uuidSchema = z.string().uuid()

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" }
    )
  }
}

function trimOptionalString(value: string | undefined): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export async function listCourses(
  instituteId: string,
  params?: ListCoursesParams,
  options?: { signal?: AbortSignal }
): Promise<CoursesListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const sanitizedParams = params
    ? Object.fromEntries(
        Object.entries({
          ...params,
          search: trimOptionalString(params.search),
        }).filter(([, value]) => value !== undefined)
      )
    : undefined

  const validatedParams = sanitizedParams
    ? listCoursesParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/courses`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return coursesListResponseSchema.parse(data)
}

export async function getCourseDetails(
  instituteId: string,
  courseId: string,
  options?: { signal?: AbortSignal }
): Promise<AcademicCourseDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return courseDetailResponseSchema.parse(data).data.course
}

export async function createCourse(
  instituteId: string,
  input: CreateCourseInput
): Promise<AcademicCourseDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createCoursePayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/courses`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return courseDetailResponseSchema.parse(data).data.course
}

export async function updateCourse(
  instituteId: string,
  courseId: string,
  input: UpdateCourseInput
): Promise<AcademicCourseDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)
  const payload = updateCoursePayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return courseDetailResponseSchema.parse(data).data.course
}

export async function deactivateCourse(
  instituteId: string,
  courseId: string
): Promise<AcademicCourseDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/deactivate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return courseDetailResponseSchema.parse(data).data.course
}

export async function reactivateCourse(
  instituteId: string,
  courseId: string
): Promise<AcademicCourseDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/reactivate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return courseDetailResponseSchema.parse(data).data.course
}

export async function archiveCourse(
  instituteId: string,
  courseId: string
): Promise<AcademicCourseDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/archive`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return courseDetailResponseSchema.parse(data).data.course
}

export async function getCourseBranches(
  instituteId: string,
  courseId: string,
  options?: { signal?: AbortSignal }
): Promise<CourseBranchesResponse> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/branches`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return courseBranchesResponseSchema.parse(data).data
}

export async function setCourseBranches(
  instituteId: string,
  courseId: string,
  input: SetCourseBranchesInput
): Promise<CourseBranchesResponse> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)
  const payload = setCourseBranchesPayloadSchema.parse(input)

  const { data } = await http.put(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/branches`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return courseBranchesResponseSchema.parse(data).data
}

export async function setCourseBranchPricing(
  instituteId: string,
  courseId: string,
  branchId: string,
  input: SetCourseBranchPricingInput
): Promise<CourseBranchAvailability> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)
  const validatedBranchId = uuidSchema.parse(branchId)
  const payload = setCourseBranchPricingPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/branches/${validatedBranchId}`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return courseBranchPricingUpdateResponseSchema.parse(data).data.branch
}

export async function getCourseSubjects(
  instituteId: string,
  courseId: string,
  options?: { signal?: AbortSignal }
): Promise<CourseSubjectsResponse> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/subjects`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return courseSubjectsResponseSchema.parse(data).data
}

export async function assignCourseSubject(
  instituteId: string,
  courseId: string,
  input: AssignCourseSubjectInput
): Promise<AssignCourseSubjectResponse> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)
  const payload = assignCourseSubjectPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/subjects`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return assignCourseSubjectResponseSchema.parse(data).data
}

export async function reorderCourseSubjects(
  instituteId: string,
  courseId: string,
  input: ReorderCourseSubjectsInput
): Promise<CourseSubjectsResponse> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)
  const payload = reorderCourseSubjectsPayloadSchema.parse(input)

  const { data } = await http.put(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/subjects/reorder`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return courseSubjectsResponseSchema.parse(data).data
}

export async function removeCourseSubject(
  instituteId: string,
  courseId: string,
  subjectId: string
): Promise<RemoveCourseSubjectResponse> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedCourseId = uuidSchema.parse(courseId)
  const validatedSubjectId = uuidSchema.parse(subjectId)

  const { data } = await http.delete(
    `/institutes/${validatedInstituteId}/courses/${validatedCourseId}/subjects/${validatedSubjectId}`,
    { instituteId: validatedInstituteId }
  )

  return removeCourseSubjectResponseSchema.parse(data).data
}
