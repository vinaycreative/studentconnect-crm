import { instituteQueryKeys } from "@/features/institutes/keys"

export const websiteQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website"),
  overview: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "overview"),
  domains: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "website", "domains"),
  slugAvailability: (
    instituteId: string | null | undefined,
    slug: string | null | undefined
  ) => instituteQueryKeys.scoped(instituteId, "website", "slug-availability", slug ?? null),
} as const
