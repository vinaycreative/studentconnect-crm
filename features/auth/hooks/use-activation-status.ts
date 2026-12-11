"use client"

import { useQuery } from "@tanstack/react-query"

import { getActivationStatus } from "../api"
import { authQueryKeys } from "../query-keys"

export function useActivationStatus(token: string | null) {
  return useQuery({
    queryKey: authQueryKeys.activationStatus(token ?? ""),
    queryFn: () => getActivationStatus(token!),
    enabled: Boolean(token),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
}
