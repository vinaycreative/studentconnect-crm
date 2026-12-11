"use client"

import { useAuthStore } from "../store"
import { useCurrentAccount } from "./use-current-account"

export function useAuth() {
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const session = useAuthStore((state) => state.session)
  const selectedInstituteId = useAuthStore((state) => state.selectedInstituteId)

  const accountQuery = useCurrentAccount()

  return {
    status,
    isInitializing: status === "initializing",
    isAuthenticated: status === "authenticated" && accessToken !== null,
    accessToken,
    session,
    selectedInstituteId,
    account: accountQuery.data ?? null,
    isAccountLoading: accountQuery.isPending,
    isAccountError: accountQuery.isError,
    refetchAccount: accountQuery.refetch,
  }
}
