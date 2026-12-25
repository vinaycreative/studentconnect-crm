import type { z } from "zod"

import type {
  websiteDomainsSummaryResponseSchema,
  websiteMutationResponseSchema,
  websiteOverviewResponseSchema,
  websiteSlugAvailabilityResponseSchema,
  websiteSlugFormSchema,
  websiteStatusSchema,
} from "./schema"
import type {
  websiteConfigurationResponseSchema,
  websiteEditorConfigurationSchema,
  websiteEditorFieldsSchema,
  websiteSaveConfigurationResponseSchema,
  websiteTemplateSchema,
} from "./editor-schema"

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

export type WebsiteEditorConfiguration = z.infer<
  typeof websiteEditorConfigurationSchema
>
export type WebsiteEditorFields = z.infer<typeof websiteEditorFieldsSchema>
export type { WebsiteEditorPage, WebsiteEditorSection } from "./editor-schema"
export type WebsiteTemplate = z.infer<typeof websiteTemplateSchema>
export type WebsiteConfigurationResponse = z.infer<
  typeof websiteConfigurationResponseSchema
>
export type WebsiteSaveConfigurationResult = z.infer<
  typeof websiteSaveConfigurationResponseSchema
>

export type WebsiteSlugFeedback = {
  state: "invalid" | "waiting" | "checking" | "available" | "taken" | "reserved" | "error"
  message: string | null
}
