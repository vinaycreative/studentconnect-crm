"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { getSelfAuthorization } from "@/features/institutes/api"
import { instituteQueryKeys } from "@/features/institutes/keys"
import { saveLastSelectedInstituteId } from "@/features/institutes/persistence"
import { initializeInstituteContext } from "@/features/institutes/service"
import { useInstituteStore } from "@/features/institutes/store"

import { performAcceptInvitation } from "../session"
import type { AcceptInvitationRequest, AcceptInvitationResult } from "../types"

export function useAcceptInvitation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (
      request: AcceptInvitationRequest,
    ): Promise<AcceptInvitationResult> => {
      const result = await performAcceptInvitation(request)

      // Persist target institute preference so forced rediscovery selects the newly joined institute.
      saveLastSelectedInstituteId(result.account.id, result.institute.id)

      // Rediscover accessible institutes using an unscoped token and switch into the joined institute.
      await initializeInstituteContext(result.account.id, { force: true })

      // Refresh roles and branch authorization for the newly selected institute.
      const activeInstituteId = useInstituteStore.getState().activeInstituteId
      if (activeInstituteId === result.institute.id) {
        try {
          const authorization = await queryClient.fetchQuery({
            queryKey: instituteQueryKeys.scoped(
              result.institute.id,
              "me",
              "authorization",
              result.account.id,
            ),
            queryFn: () => getSelfAuthorization(result.institute.id),
            staleTime: 0,
          })
          useInstituteStore
            .getState()
            .setPermissions(authorization.effective_permissions)
        } catch {
          // RouteAuthorizationGuard will retry authorization loading on navigation.
        }
      }

      return result
    },
  })
}
