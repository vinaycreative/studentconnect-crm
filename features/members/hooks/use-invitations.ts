"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { listInvitations } from "../api"
import { memberQueryKeys } from "../keys"
import type { ListInvitationsParams } from "../types"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

function shouldRetryInvitationQuery(
  failureCount: number,
  error: unknown,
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

export function useInvitationsList(
  params?: ListInvitationsParams,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: memberQueryKeys.invitationsList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listInvitations(instituteId, params, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: shouldRetryInvitationQuery,
  })
}
