import { z } from "zod"

export const websiteFontSchema = z.enum([
  "modern-sans",
  "classic-serif",
  "geometric-sans",
])
export const websiteAppearanceOptionSchema = z.enum(["clean", "warm", "bold"])
export const websiteHexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)

/**
 * Preserve all backend-owned configuration keys while validating the branding
 * and appearance fields edited by WEB-CRM-02.
 */
export const websiteEditorConfigurationSchema = z
  .object({
    schema_version: z.literal(2),
    template: z.literal("modern"),
    branding: z
      .object({
        display_name: z.string().trim().min(1).max(180),
        logo_asset_id: z.string().uuid().nullable(),
        favicon_asset_id: z.string().uuid().nullable(),
      })
      .passthrough(),
    appearance: z
      .object({
        primary_color: websiteHexColorSchema,
        secondary_color: websiteHexColorSchema,
        font: websiteFontSchema,
        option: websiteAppearanceOptionSchema,
      })
      .passthrough(),
  })
  .passthrough()

export const websiteTemplateSchema = z
  .object({
    id: z.literal("modern"),
    display_name: z.string().min(1),
    description: z.string(),
    appearance: z
      .object({
        fonts: z.array(websiteFontSchema),
        options: z.array(websiteAppearanceOptionSchema),
        default_primary_color: websiteHexColorSchema,
        default_secondary_color: websiteHexColorSchema,
      })
      .passthrough(),
  })
  .passthrough()

export const websiteTemplatesResponseSchema = z.object({
  data: z.object({ templates: z.array(websiteTemplateSchema) }),
})

const websiteConfigurationEnvelope = z.object({
  website: z.object({ id: z.string().uuid(), slug: z.string().min(1) }),
  revision: z.number().int().positive(),
  schema_version: z.literal(2),
  configuration: websiteEditorConfigurationSchema,
})

export const websiteConfigurationResponseSchema = z.object({
  data: websiteConfigurationEnvelope.extend({
    effective_navigation: z.array(z.record(z.string(), z.unknown())).optional(),
    upgrade_available: z.boolean(),
  }),
})

export const websiteSaveConfigurationResponseSchema = z.object({
  data: websiteConfigurationEnvelope,
})

export const websiteSaveConfigurationPayloadSchema = z
  .object({
    expected_revision: z.number().int().positive(),
    configuration: websiteEditorConfigurationSchema,
  })
  .strict()

export const websiteEditorFieldsSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a website display name.").max(180),
  primaryColor: websiteHexColorSchema,
  secondaryColor: websiteHexColorSchema,
  font: websiteFontSchema,
})

export type WebsiteEditorConfiguration = z.infer<
  typeof websiteEditorConfigurationSchema
>
export type WebsiteTemplate = z.infer<typeof websiteTemplateSchema>
export type WebsiteEditorFields = z.infer<typeof websiteEditorFieldsSchema>
