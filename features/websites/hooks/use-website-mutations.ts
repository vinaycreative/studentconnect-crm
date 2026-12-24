"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  initializeWebsite,
  saveWebsiteConfiguration,
  updateWebsiteSlug,
} from "../api"
import { websiteQueryKeys } from "../keys"
import type {
  WebsiteConfigurationResponse,
  WebsiteEditorConfiguration,
} from "../types"
import {
  confirmWebsiteTestimonialConsent,
  createWebsiteTestimonial,
  removeWebsiteTestimonial,
  updateWebsiteTestimonial,
  withdrawWebsiteTestimonialConsent,
} from "../marketing-api"
import type { WebsiteTestimonialPayload } from "../marketing-schema"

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

export function useSaveWebsiteConfiguration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables: {
      instituteId: string
      expectedRevision: number
      configuration: WebsiteEditorConfiguration
    }) => {
      assertExpectedInstitute(variables.instituteId)
      return saveWebsiteConfiguration(
        variables.instituteId,
        variables.expectedRevision,
        variables.configuration
      )
    },
    onSuccess: (result, variables) => {
      queryClient.setQueryData<WebsiteConfigurationResponse["data"]>(
        websiteQueryKeys.configuration(variables.instituteId),
        (current) => {
          if (!current) return current
          return {
            ...current,
            website: result.website,
            revision: result.revision,
            schema_version: result.schema_version,
            configuration: result.configuration,
          }
        }
      )
      return queryClient.invalidateQueries({
        queryKey: websiteQueryKeys.overview(variables.instituteId),
      })
    },
  })
}

function invalidateWebsiteMarketing(queryClient: ReturnType<typeof useQueryClient>, instituteId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.root(instituteId) }),
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.configuration(instituteId) }),
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.overview(instituteId) }),
  ])
}

export function useCreateWebsiteTestimonial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { instituteId: string; expectedRevision: number; input: WebsiteTestimonialPayload }) => { assertExpectedInstitute(v.instituteId); return createWebsiteTestimonial(v.instituteId, v.expectedRevision, v.input) },
    onSuccess: (_data, v) => invalidateWebsiteMarketing(queryClient, v.instituteId),
  })
}

export function useUpdateWebsiteTestimonial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { instituteId: string; testimonialId: string; expectedRevision: number; input: WebsiteTestimonialPayload & { is_visible: boolean } }) => { assertExpectedInstitute(v.instituteId); return updateWebsiteTestimonial(v.instituteId, v.testimonialId, v.expectedRevision, v.input) },
    onSuccess: (_data, v) => invalidateWebsiteMarketing(queryClient, v.instituteId),
  })
}

export function useRemoveWebsiteTestimonial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { instituteId: string; testimonialId: string; expectedRevision: number }) => { assertExpectedInstitute(v.instituteId); return removeWebsiteTestimonial(v.instituteId, v.testimonialId, v.expectedRevision) },
    onSuccess: (_data, v) => invalidateWebsiteMarketing(queryClient, v.instituteId),
  })
}

export function useConfirmWebsiteTestimonialConsent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { instituteId: string; testimonialId: string; expectedRevision: number }) => { assertExpectedInstitute(v.instituteId); return confirmWebsiteTestimonialConsent(v.instituteId, v.testimonialId, v.expectedRevision) },
    onSuccess: (_data, v) => invalidateWebsiteMarketing(queryClient, v.instituteId),
  })
}

export function useWithdrawWebsiteTestimonialConsent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { instituteId: string; testimonialId: string; expectedRevision: number; reason: string }) => { assertExpectedInstitute(v.instituteId); return withdrawWebsiteTestimonialConsent(v.instituteId, v.testimonialId, v.expectedRevision, v.reason) },
    onSuccess: (_data, v) => invalidateWebsiteMarketing(queryClient, v.instituteId),
  })
}
