"use client"

import { useQuery, type QueryKey } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError, isRequestCanceledError } from "@/lib/http"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

export function shouldRetrySubscriptionQuery(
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

export function useAuthenticatedSubscriptionQuery<TData>(options: {
  getKey: (accountId: string | null, instituteId: string | null) => QueryKey
  queryFn: () => Promise<TData>
}) {
  const { isAuthenticated, account } = useAuth()
  const accountId = account?.id ?? null
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: options.getKey(accountId, activeInstituteId),
    queryFn: options.queryFn,
    enabled: isAuthenticated && Boolean(accountId) && isInstituteReady,
    retry: shouldRetrySubscriptionQuery,
  })
}
