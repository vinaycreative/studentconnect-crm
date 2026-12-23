import type { z } from "zod"

import type {
  websiteDomainsSummaryResponseSchema,
  websiteMutationResponseSchema,
  websiteOverviewResponseSchema,
  websiteSlugAvailabilityResponseSchema,
  websiteSlugFormSchema,
  websiteStatusSchema,
} from "./schema"

export type WebsiteStatus = z.infer<typeof websiteStatusSchema>
export type WebsiteOverviewResult = z.infer<typeof websiteOverviewResponseSchema>
export type WebsiteOverview = WebsiteOverviewResult["data"]["website"]
export type WebsiteDomainsSummary = z.infer<
  typeof websiteDomainsSummaryResponseSchema
>["data"]
export type WebsiteSlugAvailability = z.infer<
  typeof websiteSlugAvailabilityResponseSchema
>["data"]
export type WebsiteMutationResult = z.infer<
  typeof websiteMutationResponseSchema
>["data"]
export type WebsiteSlugFormInput = z.input<typeof websiteSlugFormSchema>

export type WebsiteSlugFeedback = {
  state: "invalid" | "waiting" | "checking" | "available" | "taken" | "reserved" | "error"
  message: string | null
}
