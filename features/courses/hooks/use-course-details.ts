"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getCourseBranches, getCourseDetails, getCourseSubjects } from "../api"
import { courseQueryKeys } from "../keys"
import { shouldRetryCourseQuery } from "./use-courses"

export function useCourseDetails(
  courseId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: courseQueryKeys.detail(instituteId, courseId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!courseId) {
        throw new HttpError("Course UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getCourseDetails(instituteId, courseId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(courseId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryCourseQuery,
  })
}

export function useCourseBranches(
  courseId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: courseQueryKeys.branches(instituteId, courseId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!courseId) {
        throw new HttpError("Course UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getCourseBranches(instituteId, courseId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(courseId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryCourseQuery,
  })
}

export function useCourseSubjects(
  courseId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: courseQueryKeys.subjects(instituteId, courseId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!courseId) {
        throw new HttpError("Course UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getCourseSubjects(instituteId, courseId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(courseId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryCourseQuery,
  })
}
