"use client"

import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import { listRoles } from "../api"
import { roleQueryKeys } from "../keys"
import type { ListRolesParams } from "../types"
import { shouldRetryRoleQuery } from "./use-permissions-catalog"

export function useRolesList(
  params?: ListRolesParams,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated } = useAuth()
  const activeInstituteId = useInstituteStore((state) => state.activeInstituteId)
  const initStatus = useInstituteStore((state) => state.initStatus)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isInstituteReady =
    initStatus === "ready" && Boolean(activeInstituteId) && !isSwitching

  return useQuery({
    queryKey: roleQueryKeys.list(activeInstituteId, params),
    queryFn: ({ signal }) => {
      if (!activeInstituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listRoles(activeInstituteId, params, { signal })
    },
    enabled:
      isAuthenticated &&
      isInstituteReady &&
      (options?.enabled ?? true),
    retry: shouldRetryRoleQuery,
  })
}
