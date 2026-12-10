"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getAcademicSessionDetails } from "../api"
import { academicSessionQueryKeys } from "../keys"
import { shouldRetryAcademicSessionQuery } from "./use-academic-sessions"

export function useAcademicSessionDetails(
  sessionId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: academicSessionQueryKeys.detail(instituteId, sessionId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!sessionId) {
        throw new HttpError("Academic session UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getAcademicSessionDetails(instituteId, sessionId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(sessionId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryAcademicSessionQuery,
  })
}
