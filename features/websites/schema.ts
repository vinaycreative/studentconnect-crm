import { z } from "zod"

import { websiteDomainRecordSchema } from "./domain-schema"

export const websiteStatusSchema = z.enum(["draft", "published", "unpublished"])

/** Mirrors the backend slug format. Platform-reserved names are left to the API. */
export const websiteSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Use at least 3 characters.")
  .max(63, "Use no more than 63 characters.")
  .regex(
    /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/,
    "Use lowercase letters, numbers, and hyphens. Start and end with a letter or number."
  )

export const websiteSlugFormSchema = z.object({ slug: websiteSlugSchema })

export const websiteOverviewSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  status: websiteStatusSchema,
  default_hostname: z.string().min(1),
  default_website_url: z.string().url(),
  draft_revision: z.number().int().nonnegative(),
  published_revision: z.number().int().nonnegative().nullable(),
  first_published_at: z.string().nullable(),
  published_at: z.string().nullable(),
  unpublished_at: z.string().nullable(),
  has_unpublished_changes: z.boolean(),
})

export const websiteOverviewResponseSchema = z.object({
  data: z.object({
    configured: z.boolean(),
    default_domain_suffix: z.string().min(1),
    website: websiteOverviewSchema.nullable(),
    entitlement: z.object({
      enabled: z.boolean(),
      subscription_status: z.string(),
    }),
    effective_availability: z.object({
      available: z.boolean(),
      reason: z
        .enum([
          "manually_unpublished",
          "not_published",
          "institute_unavailable",
          "subscription_unavailable",
          "website_entitlement_disabled",
          "published_snapshot_invalid",
        ])
        .nullable(),
    }),
    permitted_actions: z.object({
      initialize: z.boolean(),
      manage_identity: z.boolean(),
      preview: z.boolean(),
      publish: z.boolean(),
      unpublish: z.boolean(),
      revoke_content: z.boolean(),
    }),
  }),
})

export const websiteDomainsSummaryResponseSchema = z.object({
  data: z.object({
    default_domain_suffix: z.string().min(1),
    default_hostname: z.string().min(1),
    default_website_url: z.string().url(),
    configured_primary_hostname: z.string().min(1).nullable(),
    effective_primary_hostname: z.string().min(1),
    effective_primary_url: z.string().url(),
    domains: z.array(
      websiteDomainRecordSchema.extend({
        registrable_domain: z.string().min(1),
        verification_token: z.string().nullable(),
        verified: z.boolean(),
        active: z.boolean(),
        created_at: z.string().datetime(),
        updated_at: z.string().datetime(),
        permitted_actions: z.object({ disconnect: z.boolean(), verify: z.boolean() }),
      })
    ),
    entitlement: z.object({ custom_domain_enabled: z.boolean() }),
    website_available: z.boolean(),
  }),
})

export const websiteSlugAvailabilityResponseSchema = z.object({
  data: z.object({
    valid: z.boolean(),
    available: z.boolean(),
  }),
})

export const websiteMutationResponseSchema = z.object({
  data: z.object({
    configured: z.literal(true),
    website: websiteOverviewSchema,
  }),
})

export const websiteInitializePayloadSchema = z
  .object({ slug: websiteSlugSchema.optional() })
  .strict()

export const websiteUpdateSlugPayloadSchema = z
  .object({ slug: websiteSlugSchema })
  .strict()

export type WebsiteSlugFormValues = z.input<typeof websiteSlugFormSchema>
