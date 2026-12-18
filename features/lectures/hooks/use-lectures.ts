"use client"

import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { getLecture, listAllLectures } from "../api"
import { lectureQueryKeys } from "../keys"
import type { LectureQuery } from "../api"

export function shouldRetryLectureQuery(count: number, error: unknown) {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError && (error.status !== null && [400, 401, 403, 404].includes(error.status) || ["CONFIG_ERROR", "INSTITUTE_CONTEXT_MISSING", "INSTITUTE_CONTEXT_TRANSITIONING", "INSTITUTE_CONTEXT_MISMATCH"].includes(error.code ?? ""))) return false
  return count < 1
}

export function useLecturesList(query: LectureQuery, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: lectureQueryKeys.list(instituteId, query),
    queryFn: ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return listAllLectures(instituteId, query, signal)
    },
    enabled: Boolean(instituteId) && isReady && !isSwitching && enabled,
    staleTime: 30_000,
    retry: shouldRetryLectureQuery,
  })
}

export function useLectureDetails(lectureId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: lectureQueryKeys.detail(instituteId, lectureId),
    queryFn: ({ signal }) => {
      if (!instituteId || !lectureId) throw new HttpError("Lecture is unavailable.", { code: "LECTURE_REQUIRED" })
      return getLecture(instituteId, lectureId, signal)
    },
    enabled: Boolean(instituteId && lectureId) && isReady && !isSwitching && enabled,
    retry: shouldRetryLectureQuery,
  })
}
