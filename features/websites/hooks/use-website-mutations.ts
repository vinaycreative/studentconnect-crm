"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import { initializeWebsite, updateWebsiteSlug } from "../api"
import { websiteQueryKeys } from "../keys"

function assertExpectedInstitute(instituteId: string): void {
  const state = useInstituteStore.getState()
  if (state.isSwitching) {
    throw new HttpError("Institute context is changing. Try again.", {
      code: "INSTITUTE_CONTEXT_TRANSITIONING",
    })
  }
  if (state.activeInstituteId !== instituteId) {
    throw new HttpError("The active institute changed. Review the website and try again.", {
      code: "INSTITUTE_CONTEXT_MISMATCH",
    })
  }
}

export function useInitializeWebsite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables: { instituteId: string; slug: string }) => {
      assertExpectedInstitute(variables.instituteId)
      return initializeWebsite(variables.instituteId, { slug: variables.slug })
    },
    onSuccess: (_result, variables) =>
      queryClient.invalidateQueries({
        queryKey: websiteQueryKeys.root(variables.instituteId),
      }),
  })
}

export function useUpdateWebsiteSlug() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables: { instituteId: string; slug: string }) => {
      assertExpectedInstitute(variables.instituteId)
      return updateWebsiteSlug(variables.instituteId, variables.slug)
    },
    onSuccess: (_result, variables) =>
      queryClient.invalidateQueries({
        queryKey: websiteQueryKeys.root(variables.instituteId),
      }),
  })
}
