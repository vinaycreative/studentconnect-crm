import { z } from "zod"

const nullableText = z.string().nullable()
const uuid = z.string().uuid()

export const websiteProfileSchema = z.object({
  id: uuid,
  institute_id: uuid,
  website_id: uuid,
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
}).passthrough()

export const websiteCourseItemSchema = z.object({
  course: z.object({ id: uuid, name: z.string(), description: z.string().nullable().optional(), duration_value: z.number().nullable().optional(), duration_unit: z.string().nullable().optional(), status: z.string(), branch_availability_type: z.string().optional() }).passthrough(),
  available_branch_ids: z.array(uuid), configured: z.boolean(), eligible: z.boolean(), profile: websiteProfileSchema.nullable(),
})
export const websiteFacultyItemSchema = z.object({
  professor: z.object({ id: uuid, professor_code: z.string().nullable().optional(), status: z.string(), qualifications: z.string().nullable().optional(), teaching_experience_months: z.number().nullable().optional() }).passthrough(),
  configured: z.boolean(), eligible: z.boolean(), profile: websiteProfileSchema.nullable(),
})
export const websiteBranchItemSchema = z.object({
  branch: z.object({ id: uuid, code: z.string().nullable().optional(), name: z.string(), address: z.string().nullable().optional(), city: z.string().nullable().optional(), state: z.string().nullable().optional(), postal_code: z.string().nullable().optional(), status: z.string() }).passthrough(),
  configured: z.boolean(), eligible: z.boolean(), profile: websiteProfileSchema.nullable(),
})
function listSchema(key: "courses" | "faculty" | "branches", item: z.ZodTypeAny) {
  return z.object({ data: z.object({ [key]: z.array(item) }), pagination: z.object({ limit: z.number(), offset: z.number(), total: z.number() }) })
}
export const websiteCourseListSchema = listSchema("courses", websiteCourseItemSchema)
export const websiteFacultyListSchema = listSchema("faculty", websiteFacultyItemSchema)
export const websiteBranchListSchema = listSchema("branches", websiteBranchItemSchema)
export const websiteProfileResponseSchema = z.object({ data: websiteProfileSchema })
export const websiteRemovedResponseSchema = z.object({ data: z.record(z.string(), z.unknown()).optional() }).passthrough()

export const courseProfilePayloadSchema = z.object({
  slug: z.string().trim().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  short_description: z.string().trim().max(280), description: z.string().trim().max(5000), eligibility: z.string().trim().max(2000),
  highlights: z.array(z.object({ title: z.string().trim().min(1).max(120), description: z.string().trim().max(500) }).strict()).max(20),
  cover_asset_id: uuid.nullable(), price_display_mode: z.enum(["hidden", "starting_from", "fixed"]), display_price: z.number().finite().nonnegative().max(999999999).nullable(),
  seo: z.object({ title: z.string().max(180).nullable(), description: z.string().max(320).nullable(), social_image_asset_id: uuid.nullable() }).strict(),
  is_visible: z.boolean(), display_order: z.number().int().min(0).max(100000),
}).strict().superRefine((v, ctx) => { if (v.price_display_mode === "hidden" && v.display_price !== null) ctx.addIssue({ code:"custom", path:["display_price"], message:"Hidden prices must be cleared." }); if (v.price_display_mode !== "hidden" && v.display_price === null) ctx.addIssue({ code:"custom", path:["display_price"], message:"Enter a marketing price." }) })
export const facultyProfilePayloadSchema = z.object({
  display_name: z.string().trim().min(1).max(180), designation: z.string().trim().max(180), qualification: z.string().trim().max(1000), experience_years: z.number().int().min(0).max(80).nullable(), specializations: z.array(z.string().trim().min(1).max(100)).max(20), biography: z.string().trim().max(5000), photo_asset_id: uuid.nullable(), is_visible: z.boolean(), display_order: z.number().int().min(0).max(100000), consent_action: z.literal("confirm").optional(),
}).strict()
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const openingHoursSchema = z.partialRecord(z.enum(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]), z.object({ closed: z.boolean(), open: time.nullable(), close: time.nullable() }).strict().superRefine((v, ctx) => { if (v.closed && (v.open || v.close)) ctx.addIssue({code:"custom",message:"Closed days must not have times."}); if (!v.closed && (!v.open || !v.close || v.open >= v.close)) ctx.addIssue({code:"custom",message:"Set an opening time before the closing time."}) }))
const publicPhone = nullableText.refine(v => v === null || /^\+?\d[\d ()-]{5,39}$/.test(v), "Enter a valid public phone number.")
export const branchProfilePayloadSchema = z.object({
  description: z.string().trim().max(5000), public_phone: publicPhone, public_email: z.string().email().nullable(), whatsapp_number: publicPhone,
  opening_hours: openingHoursSchema, maps_url: z.string().url().refine(v => /^https?:\/\//i.test(v), "Use an HTTP(S) map URL.").nullable(), cover_asset_id: uuid.nullable(), is_visible: z.boolean(), display_order: z.number().int().min(0).max(100000),
}).strict()
function formText(value: unknown): string { return typeof value === "string" ? value : "" }
function formList(value: unknown): string[] { return formText(value).split(",").map((item) => item.trim()).filter(Boolean) }
function formJson(value: unknown, fallback: unknown): unknown { const text = formText(value); return text ? JSON.parse(text) : fallback }

/** Maps course editor-only fields into the strict backend profile contract. */
export function courseProfilePayloadFromForm(form: Record<string, unknown>) {
  const priceMode = form.price_display_mode === "starting_from" || form.price_display_mode === "fixed" ? form.price_display_mode : "hidden"
  return courseProfilePayloadSchema.parse({
    slug: formText(form.slug).trim() || undefined,
    short_description: formText(form.short_description),
    description: formText(form.description),
    eligibility: formText(form.eligibility),
    highlights: formJson(form.highlightsText, Array.isArray(form.highlights) ? form.highlights : []),
    cover_asset_id: typeof form.cover_asset_id === "string" ? form.cover_asset_id : null,
    price_display_mode: priceMode,
    display_price: priceMode === "hidden" ? null : Number(form.display_price),
    seo: form.seo,
    is_visible: form.is_visible === true,
    display_order: Number(form.display_order ?? 0),
  })
}

/** Maps faculty editor-only fields into the strict backend profile contract. */
export function facultyProfilePayloadFromForm(form: Record<string, unknown>) {
  const years = form.experience_years
  return facultyProfilePayloadSchema.parse({
    display_name: formText(form.display_name),
    designation: formText(form.designation),
    qualification: formText(form.qualification),
    experience_years: years === null || formText(years) === "" ? null : Number(years),
    specializations: formList(form.specializationsText),
    biography: formText(form.biography),
    photo_asset_id: typeof form.photo_asset_id === "string" ? form.photo_asset_id : null,
    is_visible: form.is_visible === true,
    display_order: Number(form.display_order ?? 0),
  })
}

/** Maps branch editor-only JSON/contact fields into the strict backend profile contract. */
export function branchProfilePayloadFromForm(form: Record<string, unknown>) {
  return branchProfilePayloadSchema.parse({
    description: formText(form.description),
    public_phone: formText(form.public_phone).trim() || null,
    public_email: formText(form.public_email).trim() || null,
    whatsapp_number: formText(form.whatsapp_number).trim() || null,
    opening_hours: typeof form.opening_hours === "string" ? formJson(form.opening_hours, {}) : form.opening_hours ?? {},
    maps_url: formText(form.maps_url).trim() || null,
    cover_asset_id: typeof form.cover_asset_id === "string" ? form.cover_asset_id : null,
    is_visible: form.is_visible === true,
    display_order: Number(form.display_order ?? 0),
  })
}

export const revocationPayloadSchema = z.object({ target_type: z.enum(["course_profile", "faculty_profile", "branch_profile", "achievement", "testimonial"]), target_id: uuid, reason: z.string().trim().min(1).max(1000) }).strict()
