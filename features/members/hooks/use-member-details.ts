"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import {
  getMemberBranchAccess,
  getMemberDetails,
  getMemberPermissions,
  getMemberRoles,
} from "../api"
import { memberQueryKeys } from "../keys"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

function shouldRetryDetailQuery(failureCount: number, error: unknown): boolean {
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

export function useMemberDetails(
  memberId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: memberQueryKeys.detail(instituteId, memberId),
    queryFn: ({ signal }) => {
      if (!instituteId || !memberId) {
        throw new HttpError("Institute and member UUIDs are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getMemberDetails(instituteId, memberId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(memberId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryDetailQuery,
  })
}

export function useMemberPermissions(
  memberId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: memberQueryKeys.permissions(instituteId, memberId),
    queryFn: ({ signal }) => {
      if (!instituteId || !memberId) {
        throw new HttpError("Institute and member UUIDs are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getMemberPermissions(instituteId, memberId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(memberId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryDetailQuery,
  })
}

export function useMemberRoles(
  memberId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: memberQueryKeys.roles(instituteId, memberId),
    queryFn: ({ signal }) => {
      if (!instituteId || !memberId) {
        throw new HttpError("Institute and member UUIDs are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getMemberRoles(instituteId, memberId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(memberId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryDetailQuery,
  })
}

export function useMemberBranchAccess(
  memberId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: memberQueryKeys.branches(instituteId, memberId),
    queryFn: ({ signal }) => {
      if (!instituteId || !memberId) {
        throw new HttpError("Institute and member UUIDs are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getMemberBranchAccess(instituteId, memberId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(memberId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryDetailQuery,
  })
}
