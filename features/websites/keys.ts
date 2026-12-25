import { instituteQueryKeys } from "@/features/institutes/keys"

export const websiteQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website"),
  overview: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "overview"),
  domains: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "domains"),
  templates: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "templates"),
  configuration: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "configuration"),
  draftPreview: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "draft-preview"),
  eligibleAchievements: (instituteId: string | null | undefined, offset = 0) =>
    instituteQueryKeys.scoped(instituteId, "website", "eligible-achievements", offset),
  testimonials: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "testimonials"),
  assets: (instituteId: string | null | undefined, assetType?: string, status = "available", offset = 0) =>
    instituteQueryKeys.scoped(instituteId, "website", "assets", assetType ?? null, status, offset),
  assetPreview: (instituteId: string | null | undefined, assetId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "asset-preview", assetId ?? null),
  slugAvailability: (
    instituteId: string | null | undefined,
    slug: string | null | undefined
  ) => instituteQueryKeys.scoped(instituteId, "website", "slug-availability", slug ?? null),
} as const
