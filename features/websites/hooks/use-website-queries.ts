"use client"

import { useQuery } from "@tanstack/react-query"

import { useAuth } from "@/features/auth"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import {
  getWebsiteDomainsSummary,
  getWebsiteDomain,
  getWebsiteDraftPreview,
  getWebsiteConfiguration,
  getWebsiteOverview,
  getWebsiteSlugAvailability,
  getWebsiteTemplates,
} from "../api"
import { websiteQueryKeys } from "../keys"
import { websiteSlugSchema } from "../schema"
import { getEligibleWebsiteAchievements, getWebsiteTestimonials } from "../marketing-api"
import { getWebsiteAssetPreview, getWebsiteAssets } from "../media-api"
import type { WebsiteAssetType } from "../media-schema"

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409])

export function shouldRetryWebsiteQuery(
  failureCount: number,
  error: unknown
): boolean {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError) {
    if (
      error.code === "CONFIG_ERROR" ||
      error.code === "INSTITUTE_CONTEXT_TRANSITIONING" ||
      error.code === "INSTITUTE_CONTEXT_MISSING" ||
      error.code === "INSTITUTE_CONTEXT_MISMATCH"
    ) {
      return false
    }
    if (error.status !== null && NON_RETRYABLE_STATUSES.has(error.status)) {
      return false
    }
  }
  return failureCount < 1
}

export function useWebsiteOverview() {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled = isAuthenticated && isReady && Boolean(instituteId) && !isSwitching

  return useQuery({
    queryKey: websiteQueryKeys.overview(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getWebsiteOverview(instituteId, { signal })
    },
    enabled,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteDomainsSummary(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    isAuthenticated &&
    isReady &&
    Boolean(instituteId) &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: websiteQueryKeys.domains(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getWebsiteDomainsSummary(instituteId, { signal })
    },
    enabled,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteDomainDetails(domainId: string | null) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled = isAuthenticated && isReady && Boolean(instituteId && domainId) && !isSwitching
  return useQuery({
    queryKey: [...websiteQueryKeys.domains(instituteId), "detail", domainId],
    queryFn: ({ signal }) => {
      if (!instituteId || !domainId) throw new HttpError("Website domain and institute are required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return getWebsiteDomain(instituteId, domainId, { signal })
    },
    enabled,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteDraftPreview(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled = isAuthenticated && isReady && Boolean(instituteId) && !isSwitching && (options?.enabled ?? false)
  return useQuery({
    queryKey: websiteQueryKeys.draftPreview(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return getWebsiteDraftPreview(instituteId, { signal })
    },
    enabled,
    staleTime: 0,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteSlugAvailability(slug: string | null) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const parsedSlug = slug ? websiteSlugSchema.safeParse(slug) : null
  const validSlug = parsedSlug?.success ? parsedSlug.data : null
  const enabled =
    isAuthenticated &&
    isReady &&
    Boolean(instituteId) &&
    !isSwitching &&
    Boolean(validSlug)

  return useQuery({
    queryKey: websiteQueryKeys.slugAvailability(instituteId, validSlug),
    queryFn: ({ signal }) => {
      if (!instituteId || !validSlug) {
        throw new HttpError("A valid website slug and institute are required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getWebsiteSlugAvailability(instituteId, validSlug, { signal })
    },
    enabled,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteTemplates(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    isAuthenticated &&
    isReady &&
    Boolean(instituteId) &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: websiteQueryKeys.templates(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getWebsiteTemplates(instituteId, { signal })
    },
    enabled,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteConfiguration(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    isAuthenticated &&
    isReady &&
    Boolean(instituteId) &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: websiteQueryKeys.configuration(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getWebsiteConfiguration(instituteId, { signal })
    },
    enabled,
    retry: shouldRetryWebsiteQuery,
  })
}

export function useEligibleWebsiteAchievements(offset = 0, options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: websiteQueryKeys.eligibleAchievements(instituteId, offset),
    queryFn: ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return getEligibleWebsiteAchievements(instituteId, { limit: 50, offset, signal })
    },
    enabled: isAuthenticated && isReady && Boolean(instituteId) && !isSwitching && (options?.enabled ?? true),
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteTestimonials(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: websiteQueryKeys.testimonials(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return getWebsiteTestimonials(instituteId, signal)
    },
    enabled: isAuthenticated && isReady && Boolean(instituteId) && !isSwitching && (options?.enabled ?? true),
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteAssets(options: { assetType?: WebsiteAssetType; status?: "available" | "revoked"; offset?: number; enabled?: boolean } = {}) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: websiteQueryKeys.assets(instituteId, options.assetType, options.status ?? "available", options.offset ?? 0),
    queryFn: ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return getWebsiteAssets(instituteId, { assetType: options.assetType, status: options.status, limit: 50, offset: options.offset ?? 0, signal })
    },
    enabled: isAuthenticated && isReady && Boolean(instituteId) && !isSwitching && (options.enabled ?? true),
    retry: shouldRetryWebsiteQuery,
  })
}

export function useWebsiteAssetPreview(assetId: string | null, enabled = true) {
  const { isAuthenticated } = useAuth()
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: websiteQueryKeys.assetPreview(instituteId, assetId),
    queryFn: ({ signal }) => {
      if (!instituteId || !assetId) throw new HttpError("An active institute and website asset are required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return getWebsiteAssetPreview(instituteId, assetId, signal)
    },
    enabled: enabled && isAuthenticated && isReady && Boolean(instituteId && assetId) && !isSwitching,
    staleTime: 25_000,
    gcTime: 45_000,
    refetchOnWindowFocus: false,
    retry: shouldRetryWebsiteQuery,
  })
}
