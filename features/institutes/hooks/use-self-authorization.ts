"use client"

import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { getSelfAuthorization } from "../api"
import { instituteQueryKeys } from "../keys"
import { useInstituteStore } from "../store"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

function shouldRetryAuthorizationQuery(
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

export function useSelfAuthorization() {
  const { isAuthenticated, account } = useAuth()
  const accountId = account?.id ?? null
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)
  const setPermissions = useInstituteStore((state) => state.setPermissions)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  const query = useQuery({
    queryKey: instituteQueryKeys.scoped(
      activeInstituteId,
      "me",
      "authorization",
      accountId
    ),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getSelfAuthorization(activeInstituteId, { signal })
    },
    enabled: isAuthenticated && Boolean(accountId) && isInstituteReady,
    staleTime: Infinity,
    refetchOnReconnect: false,
    retry: shouldRetryAuthorizationQuery,
  })

  useEffect(() => {
    const data = query.data
    if (!data || !activeInstituteId || data.institute_id !== activeInstituteId) {
      return
    }
    if (useInstituteStore.getState().permissions !== data.effective_permissions) {
      setPermissions(data.effective_permissions)
    }
  }, [activeInstituteId, query.data, setPermissions])

  return query
}
