"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { listAcademicSessions } from "../api"
import { academicSessionQueryKeys } from "../keys"
import type { ListAcademicSessionsParams } from "../types"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

export function shouldRetryAcademicSessionQuery(
  failureCount: number,
  error: unknown
): boolean {
  if (isRequestCanceledError(error)) {
    return false
  }
  if (error instanceof HttpError) {
    if (
      error.code === "CONFIG_ERROR" ||
      error.code === "INSTITUTE_CONTEXT_TRANSITIONING" ||
      error.code === "INSTITUTE_CONTEXT_MISSING" ||
      error.code === "INSTITUTE_CONTEXT_MISMATCH"
    ) {
      return false
    }
    if (error.status !== null && NON_RETRYABLE_STATUSES.has(error.status)) {
      return false
    }
  }
  return failureCount < 1
}

export function useAcademicSessionsList(
  params?: ListAcademicSessionsParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: academicSessionQueryKeys.list(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listAcademicSessions(instituteId, params, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: shouldRetryAcademicSessionQuery,
  })
}
