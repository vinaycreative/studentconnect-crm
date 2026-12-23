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
  slugAvailability: (
    instituteId: string | null | undefined,
    slug: string | null | undefined
  ) => instituteQueryKeys.scoped(instituteId, "website", "slug-availability", slug ?? null),
} as const
