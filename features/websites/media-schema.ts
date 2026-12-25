import { z } from "zod"

export const websiteAssetTypeSchema = z.enum([
  "logo", "favicon", "hero", "section_image", "course_cover", "faculty_photo", "branch_cover", "social_share", "marketing",
])

export const websiteAssetSchema = z.object({
  id: z.string().uuid(),
  website_id: z.string().uuid(),
  asset_type: websiteAssetTypeSchema,
  alt_text: z.string().max(300),
  status: z.enum(["available", "revoked"]),
  revoked_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  original_filename: z.string().nullable(),
  mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]).nullable(),
  size_bytes: z.number().int().nonnegative().nullable(),
  draft_referenced: z.boolean(),
  published_referenced: z.boolean(),
  profile_referenced: z.boolean(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
})

export const websiteAssetListResponseSchema = z.object({
  data: z.object({
    assets: z.array(websiteAssetSchema),
    pagination: z.object({ limit: z.number().int().positive(), offset: z.number().int().nonnegative(), total: z.number().int().nonnegative() }),
  }),
})

export const websiteAssetUploadSchema = z.object({
  id: z.string().uuid(), website_id: z.string().uuid(), asset_type: websiteAssetTypeSchema, alt_text: z.string().max(300), status: z.literal("available"),
  created_at: z.string(), updated_at: z.string(), original_filename: z.string(), mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]), size_bytes: z.number().int().nonnegative(), width: z.number().int().positive(), height: z.number().int().positive(),
})
export const websiteAssetResponseSchema = z.object({ data: z.object({ asset: websiteAssetUploadSchema }) })
export const websiteAssetMetadataResponseSchema = z.object({
  data: z.object({
    asset: z.object({ id: z.string().uuid(), website_id: z.string().uuid(), asset_type: websiteAssetTypeSchema, alt_text: z.string().max(300), status: z.enum(["available", "revoked"]), created_at: z.string(), updated_at: z.string() }),
    draft_revision: z.number().int().positive(),
    draft_revision_changed: z.boolean(),
  }),
})
export const websiteAssetPreviewResponseSchema = z.object({ data: z.object({ url: z.string().url(), expires_in_seconds: z.literal(60) }) })
export const websiteAssetMetadataSchema = z.object({ asset_type: websiteAssetTypeSchema.optional(), alt_text: z.string().trim().max(300).optional() }).strict().refine((value) => value.asset_type !== undefined || value.alt_text !== undefined)

export type WebsiteAsset = z.infer<typeof websiteAssetSchema>
export type WebsiteAssetType = z.infer<typeof websiteAssetTypeSchema>
export type WebsiteAssetUsage = Exclude<WebsiteAssetType, "marketing">

export const websiteAssetTypesForUsage: Record<WebsiteAssetUsage, WebsiteAssetType[]> = {
  logo: ["logo", "marketing"],
  favicon: ["favicon"],
  hero: ["hero", "marketing"],
  section_image: ["section_image", "marketing"],
  course_cover: ["course_cover", "marketing"],
  faculty_photo: ["faculty_photo", "marketing"],
  branch_cover: ["branch_cover", "marketing"],
  social_share: ["social_share", "marketing"],
}

export function getWebsiteImageValidation(file: Pick<File, "name" | "type" | "size">): string | null {
  const expectedType: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  if (!expectedType[extension] || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Choose a JPEG, PNG, or WebP image."
  if (expectedType[extension] !== file.type) return "The filename extension must match the image format."
  if (!file.size || file.size > 10 * 1024 * 1024) return "Image files must be between 1 byte and 10 MiB."
  if (/[\\/\r\n\0]/.test(file.name) || file.name.length > 200) return "Use a filename up to 200 characters without path separators."
  return null
}

export function getWebsiteImageDimensionValidation(assetType: WebsiteAssetType, width: number, height: number): string | null {
  if (width < 1 || height < 1 || width > 8192 || height > 8192 || width * height > 40_000_000) return "Image dimensions must be at most 8192 pixels per side and 40 megapixels."
  if (assetType === "favicon" && (width !== height || width < 16 || width > 512)) return "Favicons must be square and between 16 and 512 pixels."
  return null
}
