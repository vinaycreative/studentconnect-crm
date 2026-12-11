"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getClassroomDetails } from "../api"
import { classroomQueryKeys } from "../keys"
import { shouldRetryClassroomQuery } from "./use-classrooms"

export function useClassroomDetails(
  classroomId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: classroomQueryKeys.detail(instituteId, classroomId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!classroomId) {
        throw new HttpError("Classroom UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getClassroomDetails(instituteId, classroomId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(classroomId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryClassroomQuery,
  })
}
