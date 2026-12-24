import { z } from "zod"

import { websiteTestimonialSchema } from "./editor-schema"

export const eligibleWebsiteAchievementSchema = z.object({
  id: z.string().uuid(),
  source_type: z.enum(["internal", "external"]),
  category: z.string(),
  status: z.string(),
  verified_at: z.string(),
  approved_at: z.string().nullable(),
  title: z.string(),
  consented_fields: z.array(z.string()),
})

export const eligibleWebsiteAchievementsResponseSchema = z.object({
  data: z.object({
    achievements: z.array(eligibleWebsiteAchievementSchema),
    limit: z.number().int(),
    offset: z.number().int(),
  }),
})

export const websiteTestimonialsResponseSchema = z.object({
  data: z.object({ testimonials: z.array(websiteTestimonialSchema), revision: z.number().int().positive() }),
})

export const websiteTestimonialPayloadSchema = z.object({
  author_name: z.string().trim().min(1).max(180).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value)),
  author_type: z.enum(["student", "parent"]),
  text: z.string().trim().min(1).max(2000).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value)),
  course_or_designation: z.string().trim().max(160).nullable(),
  rating: z.number().int().min(1).max(5).nullable(),
  photo_asset_id: z.string().uuid().nullable(),
  display_order: z.number().int().min(0).max(100000),
}).strict()

export type WebsiteTestimonial = z.infer<typeof websiteTestimonialSchema>
export type WebsiteTestimonialPayload = z.infer<typeof websiteTestimonialPayloadSchema>
