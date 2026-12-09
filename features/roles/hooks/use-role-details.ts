"use client"

import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import { getRoleDetails } from "../api"
import { roleQueryKeys } from "../keys"
import { shouldRetryRoleQuery } from "./use-permissions-catalog"

export function useRoleDetails(
  roleId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: roleQueryKeys.detail(activeInstituteId, roleId),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!roleId) {
        throw new HttpError("Role ID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getRoleDetails(activeInstituteId, roleId, { signal })
    },
    enabled:
      isAuthenticated &&
      isInstituteReady &&
      Boolean(roleId) &&
      (options?.enabled ?? true),
    retry: shouldRetryRoleQuery,
  })
}
