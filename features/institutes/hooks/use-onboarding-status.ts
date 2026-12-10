"use client"

import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { getOnboardingStatus } from "../api"
import { instituteQueryKeys } from "../keys"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

function shouldRetryOnboardingStatus(
  failureCount: number,
  error: unknown
): boolean {
  if (isRequestCanceledError(error)) {
    return false
  }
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

export function useOnboardingStatus(options?: { enabled?: boolean }) {
  const { isAuthenticated, account } = useAuth()
  const accountId = account?.id ?? null

  return useQuery({
    queryKey: instituteQueryKeys.onboardingStatus(accountId),
    queryFn: ({ signal }) => getOnboardingStatus({ signal }),
    enabled:
      isAuthenticated && Boolean(accountId) && (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryOnboardingStatus,
  })
}
