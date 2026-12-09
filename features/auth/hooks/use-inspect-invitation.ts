"use client"

import { useQuery } from "@tanstack/react-query"

import { inspectInvitation } from "../api"
import { authQueryKeys } from "../query-keys"
import { isInvitationToken } from "../schema"

export function useInspectInvitation(token: string | null) {
  return useQuery({
    queryKey: authQueryKeys.invitationInspect(token ?? ""),
    queryFn: () => inspectInvitation(token!),
    enabled: isInvitationToken(token),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
}
