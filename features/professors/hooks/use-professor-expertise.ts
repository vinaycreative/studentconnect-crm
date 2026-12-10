"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getProfessorSubjects, listProfessorSubjects } from "../api"
import { professorQueryKeys } from "../keys"
import type { ListProfessorSubjectsParams } from "../types"
import { shouldRetryProfessorQuery } from "./use-professors"

export function useProfessorSubjects(
  professorId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: professorQueryKeys.subjects(instituteId, professorId),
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
      return getProfessorSubjects(instituteId, professorId, { signal })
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

export function useProfessorSubjectMappings(
  params?: ListProfessorSubjectsParams,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: professorQueryKeys.expertiseList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listProfessorSubjects(instituteId, params, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: shouldRetryProfessorQuery,
  })
}
