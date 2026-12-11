"use client"

import { useMemo } from "react"

import {
  createAuthorizationHelpers,
  getAuthorizedBranchIds,
  getAuthorizedBranches,
} from "../authorization"
import { useInstitute } from "./use-institute"
import { useSelfAuthorization } from "./use-self-authorization"

/**
 * Centralized authorization hook for the active institute context.
 * Denies all protected permissions/capabilities while loading, switching,
 * errored, or mismatched with the active institute UUID.
 */
export function useAuthorization() {
  const { instituteId, isReady: isInstituteReady, isSwitching } = useInstitute()
  const authQuery = useSelfAuthorization()

  const validAuth = useMemo(() => {
    if (!isInstituteReady || isSwitching || !instituteId) {
      return null
    }
    const data = authQuery.data
    if (!data || data.institute_id !== instituteId) {
      return null
    }
    return data
  }, [authQuery.data, instituteId, isInstituteReady, isSwitching])

  const helpers = useMemo(
    () => createAuthorizationHelpers(validAuth),
    [validAuth]
  )

  const isLoading = !isInstituteReady || isSwitching || authQuery.isPending
  const isReady = Boolean(validAuth) && authQuery.isSuccess
  const branchIds = useMemo(() => getAuthorizedBranchIds(validAuth), [validAuth])
  const authorizedBranches = useMemo(
    () => getAuthorizedBranches(validAuth),
    [validAuth]
  )

  return {
    authorization: validAuth,
    isLoading,
    isReady,
    isError: Boolean(isInstituteReady && !isSwitching && authQuery.isError),
    error: authQuery.error ?? null,
    refetch: authQuery.refetch,
    branchIds,
    authorizedBranches,
    ...helpers,
  }
}
