"use client"

import { useQuery, type QueryKey } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { HttpError } from "@/lib/http"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

export function shouldRetrySubscriptionQuery(
  failureCount: number,
  error: unknown
): boolean {
  if (error instanceof HttpError) {
    if (error.code === "CONFIG_ERROR") {
      return false
    }
    if (error.status !== null && NON_RETRYABLE_STATUSES.has(error.status)) {
      return false
    }
  }

  return failureCount < 1
}

export function useAuthenticatedSubscriptionQuery<TData>(options: {
  getKey: (accountId: string | null) => QueryKey
  queryFn: () => Promise<TData>
}) {
  const { isAuthenticated, account } = useAuth()
  const accountId = account?.id ?? null

  return useQuery({
    queryKey: options.getKey(accountId),
    queryFn: options.queryFn,
    enabled: isAuthenticated && Boolean(accountId),
    retry: shouldRetrySubscriptionQuery,
  })
}
