"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getProfessorDetails } from "../api"
import { professorQueryKeys } from "../keys"
import { shouldRetryProfessorQuery } from "./use-professors"

export function useProfessorDetails(
  professorId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: professorQueryKeys.detail(instituteId, professorId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!professorId) {
        throw new HttpError("Professor UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getProfessorDetails(instituteId, professorId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(professorId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryProfessorQuery,
  })
}
