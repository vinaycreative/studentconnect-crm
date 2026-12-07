import { useQuery } from "@tanstack/react-query"

import { getActivationInfo } from "../api"

export const activationInfoQueryKey = (token: string) =>
  ["auth", "activation", token] as const

/** Checks an activation token. Disabled when there is no token. */
export function useActivationInfo(token: string | null) {
  return useQuery({
    queryKey: activationInfoQueryKey(token ?? ""),
    queryFn: () => getActivationInfo(token as string),
    enabled: token !== null,
    retry: false,
    staleTime: 0,
  })
}
