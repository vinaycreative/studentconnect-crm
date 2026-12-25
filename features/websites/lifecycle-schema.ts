import { z } from "zod"

import { websiteOverviewSchema } from "./schema"

export const websiteLifecycleIssueSchema = z.object({
  code: z.string().min(1),
  path: z.string().min(1),
  message: z.string().min(1),
})

export const websitePreviewSnapshotSchema = z.object({
  schema_version: z.number().int(),
  template: z.string().min(1),
  branding: z.record(z.string(), z.unknown()),
  appearance: z.record(z.string(), z.unknown()),
  header: z.record(z.string(), z.unknown()),
  navigation: z.array(z.record(z.string(), z.unknown())),
  pages: z.array(z.record(z.string(), z.unknown())),
  testimonials: z.array(z.record(z.string(), z.unknown())),
  footer: z.record(z.string(), z.unknown()),
  contact: z.record(z.string(), z.unknown()),
  lead_generation: z.record(z.string(), z.unknown()),
  privacy: z.record(z.string(), z.unknown()),
  seo: z.record(z.string(), z.unknown()),
  snapshot_schema_version: z.literal(1),
  draft_revision: z.number().int().positive(),
  website_identity: z.object({ id: z.string().uuid(), slug: z.string(), display_name: z.string() }),
  effective_navigation: z.array(z.record(z.string(), z.unknown())),
  content: z.object({
    courses: z.array(z.record(z.string(), z.unknown())),
    faculty: z.array(z.record(z.string(), z.unknown())),
    branches: z.array(z.record(z.string(), z.unknown())),
    achievements: z.array(z.record(z.string(), z.unknown())),
    testimonials: z.array(z.record(z.string(), z.unknown())),
  }),
  asset_references: z.array(z.object({
    id: z.string().uuid(),
    usage: z.string(),
    asset_type: z.string(),
    alt_text: z.string(),
  })),
}).passthrough()

export const websiteDraftPreviewResponseSchema = z.object({
  data: z.object({
    website: z.object({ id: z.string().uuid(), slug: z.string(), status: z.enum(["draft", "published", "unpublished"]) }),
    draft_revision: z.number().int().positive(),
    snapshot: websitePreviewSnapshotSchema,
    validation: z.object({
      can_publish: z.boolean(),
      errors: z.array(websiteLifecycleIssueSchema),
      warnings: z.array(websiteLifecycleIssueSchema),
      suppressed: z.array(websiteLifecycleIssueSchema),
    }),
    effective_availability: z.object({ available: z.boolean(), reason: z.string().nullable() }),
    asset_previews: z.record(z.string(), z.object({ url: z.string().min(1), expires_in_seconds: z.number().int().positive() })),
  }),
})

export const websitePreviewSessionResponseSchema = z.object({
  data: z.object({
    session_id: z.string().uuid(),
    ticket: z.string().min(32).max(512).regex(/^[A-Za-z0-9._~-]+$/),
    expires_in_seconds: z.literal(120),
    preview_origin: z.string().url(),
  }),
})

export const websiteLifecycleMutationPayloadSchema = z.object({ expected_revision: z.number().int().positive() }).strict()

export const websitePublishResponseSchema = z.object({
  data: z.object({
    website: z.object({
      website_id: z.string().uuid(),
      slug: z.string(),
      status: z.enum(["draft", "published", "unpublished"]),
      draft_revision: z.number().int().nonnegative(),
      published_revision: z.number().int().nonnegative().nullable(),
      first_published_at: z.string().nullable(),
      published_at: z.string().nullable(),
      unpublished_at: z.string().nullable(),
    }),
    validation: z.object({ warnings: z.array(websiteLifecycleIssueSchema), suppressed: z.array(websiteLifecycleIssueSchema) }),
  }),
})

export const websiteUnpublishResponseSchema = z.object({ data: z.object({ website: websiteOverviewSchema }) })

export type WebsiteLifecycleIssue = z.infer<typeof websiteLifecycleIssueSchema>
export type WebsiteDraftPreview = z.infer<typeof websiteDraftPreviewResponseSchema>["data"]

export function isWebsiteDraftRevisionPublishable(
  preview: Pick<WebsiteDraftPreview, "draft_revision"> & { validation: Pick<WebsiteDraftPreview["validation"], "can_publish"> },
  expectedRevision: number,
): boolean {
  return preview.draft_revision === expectedRevision && preview.validation.can_publish
}
