"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getEmployeeDetails } from "../api"
import { employeeQueryKeys } from "../keys"
import { shouldRetryEmployeeQuery } from "./use-employees"

export function useEmployeeDetails(
  employeeId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: employeeQueryKeys.detail(instituteId, employeeId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!employeeId) {
        throw new HttpError("Employee UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getEmployeeDetails(instituteId, employeeId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(employeeId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryEmployeeQuery,
  })
}
