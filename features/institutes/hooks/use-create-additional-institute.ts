"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { subscriptionQueryKeys } from "@/features/subscriptions"
import { HttpError } from "@/lib/http"

import { createAdditionalInstituteApi } from "../api"
import { isInstituteCreationRestrictedError } from "../errors"
import { instituteQueryKeys } from "../keys"
import { refreshAccessibleInstitutes } from "../service"
import type { CreateAdditionalInstituteInput } from "../types"

export function useCreateAdditionalInstitute() {
  const queryClient = useQueryClient()
  const { account } = useAuth()
  const accountId = account?.id ?? null

  return useMutation({
    mutationFn: (input: CreateAdditionalInstituteInput) =>
      createAdditionalInstituteApi(input),
    onSuccess: async (result) => {
      await refreshAccessibleInstitutes({
        expectedInstituteId: result.institute.id,
      }).catch(() => [])

      await Promise.allSettled([
        queryClient.invalidateQueries({
          queryKey: instituteQueryKeys.onboardingStatus(accountId),
        }),
        queryClient.invalidateQueries({
          queryKey: subscriptionQueryKeys.all,
        }),
      ])
    },
    onError: async (error) => {
      const isAmbiguousNetworkError =
        error instanceof HttpError && error.status === null

      if (isAmbiguousNetworkError) {
        await refreshAccessibleInstitutes().catch(() => [])
      }

      if (isAmbiguousNetworkError || isInstituteCreationRestrictedError(error)) {
        await Promise.allSettled([
          queryClient.invalidateQueries({
            queryKey: instituteQueryKeys.onboardingStatus(accountId),
          }),
          queryClient.invalidateQueries({
            queryKey: subscriptionQueryKeys.all,
          }),
        ])
      }
    },
  })
}
