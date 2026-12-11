"use client"

import { useQuery } from "@tanstack/react-query"

import { getCurrentAccount } from "../api"
import { authQueryKeys } from "../query-keys"
import { useAuthStore } from "../store"

export function useCurrentAccount() {
  const status = useAuthStore((state) => state.status)
  const hasToken = useAuthStore((state) => state.accessToken !== null)

  return useQuery({
    queryKey: authQueryKeys.me,
    queryFn: getCurrentAccount,
    enabled: status === "authenticated" && hasToken,
    retry: false,
  })
}
