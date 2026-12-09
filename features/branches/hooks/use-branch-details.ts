"use client"

import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import { getBranchDetails } from "../api"
import { branchQueryKeys } from "../keys"
import { shouldRetryBranchQuery } from "./use-branches"

export function useBranchDetails(
  branchId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: branchQueryKeys.detail(activeInstituteId, branchId),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!branchId) {
        throw new HttpError("Branch ID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getBranchDetails(activeInstituteId, branchId, { signal })
    },
    enabled:
      isAuthenticated &&
      isInstituteReady &&
      Boolean(branchId) &&
      (options?.enabled ?? true),
    retry: shouldRetryBranchQuery,
  })
}
