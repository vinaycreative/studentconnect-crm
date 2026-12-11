"use client"

import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { getPermissionsCatalog } from "../api"
import { roleQueryKeys } from "../keys"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

export function shouldRetryRoleQuery(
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

export function usePermissionsCatalog(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: roleQueryKeys.catalog(activeInstituteId),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getPermissionsCatalog(activeInstituteId, { signal })
    },
    enabled:
      isAuthenticated &&
      isInstituteReady &&
      (options?.enabled ?? true),
    staleTime: Infinity,
    retry: shouldRetryRoleQuery,
  })
}
