"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { listBranches } from "../api"
import { branchQueryKeys } from "../keys"
import { BRANCH_MAX_PAGE_LIMIT } from "../schema"
import type { InstituteBranch, ListBranchesParams } from "../types"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

export function shouldRetryBranchQuery(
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

export function useBranchesList(
  params?: ListBranchesParams,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: branchQueryKeys.list(activeInstituteId, params),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listBranches(activeInstituteId, params, { signal })
    },
    enabled:
      isAuthenticated &&
      isInstituteReady &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    retry: shouldRetryBranchQuery,
  })
}

async function fetchAllActiveBranches(
  instituteId: string,
  signal?: AbortSignal
): Promise<InstituteBranch[]> {
  const collected: InstituteBranch[] = []
  const seenIds = new Set<string>()
  let offset = 0

  while (true) {
    const page = await listBranches(
      instituteId,
      {
        status: "active",
        limit: BRANCH_MAX_PAGE_LIMIT,
        offset,
      },
      { signal }
    )

    const batch = page.data.branches
    for (const branch of batch) {
      if (!seenIds.has(branch.id)) {
        seenIds.add(branch.id)
        collected.push(branch)
      }
    }

    offset += batch.length
    if (
      batch.length === 0 ||
      collected.length >= page.pagination.total ||
      offset >= page.pagination.total
    ) {
      break
    }
  }

  return collected
}

/**
 * Fetches all active branches in the active institute so default-branch
 * replacement dialogs can offer every eligible active candidate.
 */
export function useEligibleReplacementBranches(
  excludeBranchId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: branchQueryKeys.replacementCandidates(activeInstituteId),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return fetchAllActiveBranches(activeInstituteId, signal)
    },
    select: (branches) =>
      branches.filter(
        (branch) =>
          branch.status === "active" &&
          (!excludeBranchId || branch.id !== excludeBranchId)
      ),
    enabled:
      isAuthenticated &&
      isInstituteReady &&
      (options?.enabled ?? true),
    retry: shouldRetryBranchQuery,
  })
}
