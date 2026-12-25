"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  initializeWebsite,
  publishWebsite,
  createWebsiteDomain,
  disconnectWebsiteDomain,
  saveWebsiteConfiguration,
  selectWebsitePrimaryDomain,
  updateWebsiteSlug,
  unpublishWebsite,
  verifyWebsiteDomain,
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
import { removeWebsiteAsset, updateWebsiteAsset, uploadWebsiteAsset } from "../media-api"
import type { WebsiteAssetType } from "../media-schema"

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

function invalidateWebsiteDomains(queryClient: ReturnType<typeof useQueryClient>, instituteId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.domains(instituteId) }),
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.overview(instituteId) }),
  ])
}

function invalidateWebsiteLifecycle(queryClient: ReturnType<typeof useQueryClient>, instituteId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.root(instituteId) }),
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.domains(instituteId) }),
  ])
}

export function usePublishWebsite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; expectedRevision: number }) => {
      assertExpectedInstitute(value.instituteId)
      return publishWebsite(value.instituteId, value.expectedRevision)
    },
    onSuccess: (_result, value) => invalidateWebsiteLifecycle(queryClient, value.instituteId),
  })
}

export function useUnpublishWebsite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; expectedRevision: number }) => {
      assertExpectedInstitute(value.instituteId)
      return unpublishWebsite(value.instituteId, value.expectedRevision)
    },
    onSuccess: (_result, value) => invalidateWebsiteLifecycle(queryClient, value.instituteId),
  })
}

export function useCreateWebsiteDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; hostname: string }) => { assertExpectedInstitute(value.instituteId); return createWebsiteDomain(value.instituteId, value.hostname) },
    onSuccess: (_result, value) => invalidateWebsiteDomains(queryClient, value.instituteId),
  })
}

export function useVerifyWebsiteDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; domainId: string }) => { assertExpectedInstitute(value.instituteId); return verifyWebsiteDomain(value.instituteId, value.domainId) },
    onSuccess: (_result, value) => invalidateWebsiteDomains(queryClient, value.instituteId),
  })
}

export function useSelectWebsitePrimaryDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; domainId: string | null }) => { assertExpectedInstitute(value.instituteId); return selectWebsitePrimaryDomain(value.instituteId, value.domainId) },
    onSuccess: (_result, value) => invalidateWebsiteDomains(queryClient, value.instituteId),
  })
}

export function useDisconnectWebsiteDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; domainId: string }) => { assertExpectedInstitute(value.instituteId); return disconnectWebsiteDomain(value.instituteId, value.domainId) },
    onSuccess: (_result, value) => invalidateWebsiteDomains(queryClient, value.instituteId),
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

function invalidateWebsiteMedia(queryClient: ReturnType<typeof useQueryClient>, instituteId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.root(instituteId) }),
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.configuration(instituteId) }),
    queryClient.invalidateQueries({ queryKey: websiteQueryKeys.overview(instituteId) }),
  ])
}

export function useUploadWebsiteAsset() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; file: File; assetType: WebsiteAssetType; altText: string; onUploadProgress?: (progress: number | null) => void }) => {
      assertExpectedInstitute(value.instituteId)
      return uploadWebsiteAsset(value.instituteId, value)
    },
    onSuccess: (_data, value) => invalidateWebsiteMedia(queryClient, value.instituteId),
  })
}

export function useUpdateWebsiteAsset() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; assetId: string; input: { alt_text?: string; asset_type?: WebsiteAssetType } }) => {
      assertExpectedInstitute(value.instituteId)
      return updateWebsiteAsset(value.instituteId, value.assetId, value.input)
    },
    onSuccess: (_data, value) => invalidateWebsiteMedia(queryClient, value.instituteId),
  })
}

export function useRemoveWebsiteAsset() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: { instituteId: string; assetId: string; mode: "remove" | "revoke" }) => {
      assertExpectedInstitute(value.instituteId)
      return removeWebsiteAsset(value.instituteId, value.assetId, value.mode)
    },
    onSuccess: (_data, value) => {
      queryClient.removeQueries({ queryKey: websiteQueryKeys.assetPreview(value.instituteId, value.assetId) })
      return invalidateWebsiteMedia(queryClient, value.instituteId)
    },
  })
}
