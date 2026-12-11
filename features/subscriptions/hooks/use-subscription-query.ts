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
  queryFn: (context: {
    accountId: string
    instituteId: string
    signal: AbortSignal
  }) => Promise<TData>
  enabled?: boolean
  ownerOnly?: boolean
}) {
  const { isAuthenticated, account } = useAuth()
  const accountId = account?.id ?? null
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const membership = useInstituteStore((state) => state.membership)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching
  const isOwnerAllowed = options.ownerOnly ? membership?.is_owner === true : true
  const isEnabled =
    isAuthenticated &&
    Boolean(accountId) &&
    isInstituteReady &&
    isOwnerAllowed &&
    (options.enabled ?? true)

  return useQuery({
    queryKey: options.getKey(accountId, activeInstituteId),
    queryFn: ({ signal }) => {
      if (!accountId || !activeInstituteId) {
        return Promise.reject(
          new HttpError("An active institute must be selected.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return options.queryFn({
        accountId,
        instituteId: activeInstituteId,
        signal,
      })
    },
    enabled: isEnabled,
    retry: shouldRetrySubscriptionQuery,
  })
}
