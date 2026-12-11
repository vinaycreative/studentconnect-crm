"use client"

import { useQuery } from "@tanstack/react-query"

import { getPasswordResetStatus } from "../api"

export function usePasswordResetStatus(token: string | null) {
  return useQuery({
    queryKey: ["auth", "password-reset-status", token ?? ""],
    queryFn: () => getPasswordResetStatus(token!),
    enabled: Boolean(token),
    retry: false,
  })
}
