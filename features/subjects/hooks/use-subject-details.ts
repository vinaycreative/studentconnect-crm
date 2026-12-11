"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getSubjectDetails } from "../api"
import { subjectQueryKeys } from "../keys"
import { shouldRetrySubjectQuery } from "./use-subjects"

export function useSubjectDetails(
  subjectId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: subjectQueryKeys.detail(instituteId, subjectId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!subjectId) {
        throw new HttpError("Subject UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getSubjectDetails(instituteId, subjectId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(subjectId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetrySubjectQuery,
  })
}
