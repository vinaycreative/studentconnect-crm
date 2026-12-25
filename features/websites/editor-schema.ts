import { z } from "zod"

export const websiteFontSchema = z.enum([
  "modern-sans",
  "classic-serif",
  "geometric-sans",
])
export const websiteAppearanceOptionSchema = z.enum(["clean", "warm", "bold"])
export const websiteHexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const websitePageTypeSchema = z.enum([
  "home",
  "about",
  "courses",
  "course_details",
  "faculty",
  "achievements",
  "contact",
])

export const websiteSectionTypesByPage = {
  home: ["hero", "institute_highlights", "about", "featured_courses", "why_choose_us", "faculty_showcase", "achievements", "testimonials", "branches", "admission_enquiry"],
  about: ["about", "institute_highlights", "why_choose_us", "faculty_showcase", "testimonials", "branches"],
  courses: ["featured_courses", "admission_enquiry"],
  course_details: ["featured_courses", "admission_enquiry"],
  faculty: ["faculty_showcase"],
  achievements: ["achievements", "testimonials"],
  contact: ["branches", "admission_enquiry"],
} as const

export const websiteSectionTypeSchema = z.enum([
  "hero",
  "institute_highlights",
  "about",
  "featured_courses",
  "why_choose_us",
  "faculty_showcase",
  "achievements",
  "testimonials",
  "branches",
  "admission_enquiry",
])
export const websiteSectionLayoutSchema = z.enum([
  "standard",
  "split",
  "centered",
  "cards",
  "minimal",
])

const shortTextSchema = z.string().trim().min(1).max(180)
const descriptionSchema = z.string().trim().max(2000)
const publicPhoneSchema = z.string().trim().regex(/^\+?[0-9][0-9 ()-]{5,39}$/)
const marketingTextSchema = z
  .string()
  .trim()
  .max(3000)
  .refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "HTML markup is not supported")
const assetIdSchema = z.string().uuid().nullable()
const uniqueReferenceIdsSchema = z.array(z.string().uuid()).max(20).superRefine((items, ctx) => {
  if (new Set(items).size !== items.length) {
    ctx.addIssue({ code: "custom", message: "References must be unique." })
  }
})
const sectionBaseSchema = {
  enabled: z.boolean(),
  layout: websiteSectionLayoutSchema,
  heading: shortTextSchema.optional(),
  description: descriptionSchema.optional(),
}

export const websiteSectionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("hero"),
    ...sectionBaseSchema,
    image_asset_id: assetIdSchema,
    cta_label: shortTextSchema.optional(),
    cta_action: z.enum(["contact", "courses", "enquiry"]).optional(),
  }).strict(),
  z.object({
    type: z.literal("institute_highlights"),
    ...sectionBaseSchema,
    items: z.array(z.object({
      label: shortTextSchema,
      value: shortTextSchema,
      icon: z.enum(["experience", "students", "awards", "faculty", "branches", "custom"]).optional(),
    }).strict()).max(8),
  }).strict(),
  z.object({
    type: z.literal("about"),
    ...sectionBaseSchema,
    image_asset_id: assetIdSchema,
    introduction: marketingTextSchema.optional(),
    vision: marketingTextSchema.optional(),
    mission: marketingTextSchema.optional(),
    teaching_approach: marketingTextSchema.optional(),
    facilities: z.array(z.object({ title: shortTextSchema, description: descriptionSchema }).strict()).max(12).optional(),
  }).strict(),
  z.object({ type: z.literal("featured_courses"), ...sectionBaseSchema, course_ids: uniqueReferenceIdsSchema }).strict(),
  z.object({
    type: z.literal("why_choose_us"),
    ...sectionBaseSchema,
    items: z.array(z.object({ title: shortTextSchema, description: descriptionSchema }).strict()).max(12),
  }).strict(),
  z.object({ type: z.literal("faculty_showcase"), ...sectionBaseSchema, faculty_ids: uniqueReferenceIdsSchema }).strict(),
  z.object({ type: z.literal("achievements"), ...sectionBaseSchema, achievement_ids: uniqueReferenceIdsSchema }).strict(),
  z.object({ type: z.literal("testimonials"), ...sectionBaseSchema, presentation: z.enum(["cards", "quotes", "carousel"]) }).strict(),
  z.object({ type: z.literal("branches"), ...sectionBaseSchema, branch_ids: uniqueReferenceIdsSchema }).strict(),
  z.object({
    type: z.literal("admission_enquiry"),
    ...sectionBaseSchema,
    cta_label: shortTextSchema,
    presentation: z.enum(["button", "compact", "full"]),
  }).strict(),
])

export const websitePageSchema = z.object({
  type: websitePageTypeSchema,
  enabled: z.boolean(),
  sections: z.array(websiteSectionSchema).max(10),
}).strict().superRefine((page, ctx) => {
  if (page.type === "home" && !page.enabled) {
    ctx.addIssue({ code: "custom", path: ["enabled"], message: "Home must remain enabled." })
  }
  const allowed = websiteSectionTypesByPage[page.type] as readonly string[]
  const seen = new Set<string>()
  page.sections.forEach((section, index) => {
    if (seen.has(section.type)) {
      ctx.addIssue({ code: "custom", path: ["sections", index, "type"], message: "A section type can appear only once per page." })
    }
    if (!allowed.includes(section.type)) {
      ctx.addIssue({ code: "custom", path: ["sections", index, "type"], message: "This section is not supported on the selected page." })
    }
    seen.add(section.type)
  })
})

const websiteNavigationItemSchema = z.object({
  page: z.enum(["home", "about", "courses", "faculty", "achievements", "contact"]),
  label: shortTextSchema,
  visible: z.boolean(),
}).strict()

export const websiteTestimonialSchema = z.object({
  id: z.string().uuid(),
  author_name: shortTextSchema,
  author_type: z.enum(["student", "parent"]),
  text: z.string().trim().min(1).max(2000).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "HTML markup is not supported."),
  course_or_designation: z.string().trim().max(160).nullable(),
  rating: z.number().int().min(1).max(5).nullable(),
  photo_asset_id: assetIdSchema,
  is_visible: z.boolean(),
  display_order: z.number().int().min(0).max(100000),
  consent_confirmed_at: z.string().datetime({ offset: true }).nullable(),
  consent_confirmed_by: z.string().uuid().nullable(),
  consent_withdrawn_at: z.string().datetime({ offset: true }).nullable(),
  consent_withdrawn_by: z.string().uuid().nullable(),
  consent_withdrawal_reason: z.string().trim().max(1000).nullable(),
}).strict()

const pageSeoSchema = z.object({
  title: z.string().trim().max(180).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "HTML markup is not supported.").nullable().optional(),
  description: z.string().trim().max(320).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "HTML markup is not supported.").nullable().optional(),
  social_image_asset_id: assetIdSchema.optional(),
}).strict()

const websiteSeoSchema = z.object({
  mode: z.literal("deferred").optional(),
  indexing_enabled: z.boolean(),
  default_title: z.string().trim().max(180).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "HTML markup is not supported.").nullable(),
  default_description: z.string().trim().max(320).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "HTML markup is not supported.").nullable(),
  social_image_asset_id: assetIdSchema,
  google_verification: z.string().trim().max(200).regex(/^[A-Za-z0-9_-]{1,200}$/).nullable(),
  pages: z.object({
    home: pageSeoSchema.optional(),
    about: pageSeoSchema.optional(),
    courses: pageSeoSchema.optional(),
    faculty: pageSeoSchema.optional(),
    achievements: pageSeoSchema.optional(),
    contact: pageSeoSchema.optional(),
  }).strict(),
}).strict()

/** Exact WEB-BE-02 schema v2 config with section types and layouts from the backend registry. */
export const websiteEditorConfigurationSchema = z.object({
  schema_version: z.literal(2),
  template: z.literal("modern"),
  branding: z.object({
    display_name: shortTextSchema,
    logo_asset_id: assetIdSchema,
    favicon_asset_id: assetIdSchema,
  }).strict(),
  appearance: z.object({
    primary_color: websiteHexColorSchema,
    secondary_color: websiteHexColorSchema,
    font: websiteFontSchema,
    option: websiteAppearanceOptionSchema,
  }).strict(),
  header: z.object({
    layout: z.enum(["standard", "centered", "compact"]),
    show_branding: z.boolean(),
    show_enquiry_cta: z.boolean(),
    enquiry_cta_label: shortTextSchema,
    show_public_contact: z.boolean(),
    show_student_portal_link: z.boolean(),
  }).strict(),
  navigation: z.array(websiteNavigationItemSchema).max(6).superRefine((items, ctx) => {
    const seen = new Set<string>()
    items.forEach((item, index) => {
      if (seen.has(item.page)) ctx.addIssue({ code: "custom", path: [index, "page"], message: "Navigation destinations must be unique." })
      seen.add(item.page)
    })
  }),
  pages: z.array(websitePageSchema).length(7).superRefine((pages, ctx) => {
    const seen = new Set<string>()
    pages.forEach((page, index) => {
      if (seen.has(page.type)) ctx.addIssue({ code: "custom", path: [index, "type"], message: "Page types must be unique." })
      seen.add(page.type)
    })
    if (!seen.has("home")) ctx.addIssue({ code: "custom", path: [], message: "Home page is required." })
  }),
  testimonials: z.array(websiteTestimonialSchema).max(40).superRefine((items, ctx) => {
    const ids = new Set<string>()
    items.forEach((item, index) => {
      if (ids.has(item.id)) ctx.addIssue({ code: "custom", path: [index, "id"], message: "Testimonial identifiers must be unique." })
      ids.add(item.id)
    })
  }),
  footer: z.object({
    layout: z.enum(["standard", "columns", "minimal"]),
    institute_description: descriptionSchema,
    show_quick_links: z.boolean(),
    show_contact: z.boolean(),
    show_social_links: z.boolean(),
    copyright_text: shortTextSchema,
    privacy_link_enabled: z.boolean(),
  }).strict(),
  contact: z.object({
    phone: publicPhoneSchema.nullable(),
    email: z.string().email().nullable(),
    address: z.string().trim().max(500).nullable(),
    city: z.string().trim().max(120).nullable(),
    state: z.string().trim().max(120).nullable(),
    postal_code: z.string().trim().max(30).nullable(),
    country_code: z.string().regex(/^[A-Z]{2}$/),
    whatsapp_number: publicPhoneSchema.nullable(),
    whatsapp_message: z.string().trim().max(500),
    social_links: z.array(z.object({
      platform: z.enum(["facebook", "instagram", "youtube", "linkedin"]),
      url: z.string().url().refine((value) => ["http:", "https:"].includes(new URL(value).protocol), "Only HTTP(S) URLs are supported."),
    }).strict()).max(8),
  }).strict(),
  lead_generation: z.object({
    enabled: z.boolean(),
    success_message: z.string().min(1).max(300),
    floating_whatsapp_enabled: z.boolean(),
    mobile_call_enabled: z.boolean(),
    email_enabled: z.boolean(),
  }).strict(),
  privacy: z.object({
    policy_mode: z.literal("institute_managed"),
    sections: z.array(z.object({ heading: shortTextSchema, body: marketingTextSchema.min(1) }).strict()).max(20),
  }).strict(),
  seo: websiteSeoSchema,
}).strict().superRefine((configuration, ctx) => {
  const enabledPages = new Set(configuration.pages.filter((page) => page.enabled).map((page) => page.type))
  configuration.navigation.forEach((item, index) => {
    if (item.visible && !enabledPages.has(item.page)) {
      ctx.addIssue({ code: "custom", path: ["navigation", index, "visible"], message: "Visible navigation items must link to enabled pages." })
    }
  })
})

export const websiteTemplateSchema = z.object({
  id: z.literal("modern"),
  display_name: z.string().min(1),
  description: z.string(),
  appearance: z.object({
    fonts: z.array(websiteFontSchema),
    options: z.array(websiteAppearanceOptionSchema),
    default_primary_color: websiteHexColorSchema,
    default_secondary_color: websiteHexColorSchema,
  }).passthrough(),
  pages: z.array(websitePageTypeSchema),
  sections: z.record(websitePageTypeSchema, z.array(websiteSectionTypeSchema)),
  layouts: z.array(websiteSectionLayoutSchema),
  header_layouts: z.array(z.enum(["standard", "centered", "compact"])),
  footer_layouts: z.array(z.enum(["standard", "columns", "minimal"])),
}).passthrough()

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

export const websiteSaveConfigurationResponseSchema = z.object({ data: websiteConfigurationEnvelope })

export const websiteSaveConfigurationPayloadSchema = z.object({
  expected_revision: z.number().int().positive(),
  configuration: websiteEditorConfigurationSchema,
}).strict()

export const websiteEditorFieldsSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a website display name.").max(180),
  primaryColor: websiteHexColorSchema,
  secondaryColor: websiteHexColorSchema,
  font: websiteFontSchema,
})

export type WebsiteEditorConfiguration = z.infer<typeof websiteEditorConfigurationSchema>
export type WebsiteTemplate = z.infer<typeof websiteTemplateSchema>
export type WebsiteEditorFields = z.infer<typeof websiteEditorFieldsSchema>
export type WebsiteEditorPage = WebsiteEditorConfiguration["pages"][number]
export type WebsiteEditorSection = WebsiteEditorPage["sections"][number]
