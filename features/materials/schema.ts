import { z } from "zod"

const uuid = z.string().uuid()
export const MATERIAL_TYPES = ["document", "image", "external_link", "video_link"] as const
export const MATERIAL_STATUSES = ["draft", "published", "archived"] as const

export const materialTargetSchema = z.union([
  z.object({ course_id: uuid }).strict(),
  z.object({ batch_id: uuid }).strict(),
])
export const academicMaterialSchema = z.object({
  id: uuid, institute_id: uuid, subject_id: uuid.nullable(), title: z.string(), description: z.string().nullable(),
  resource_type: z.enum(MATERIAL_TYPES), file_id: uuid.nullable(), external_url: z.string().nullable(),
  status: z.enum(MATERIAL_STATUSES), published_at: z.string().nullable(), created_by: uuid,
  created_at: z.string(), updated_at: z.string(),
}).passthrough()
export const materialWithTargetsSchema = academicMaterialSchema.extend({ targets: z.array(z.object({
  id: uuid, institute_id: uuid, material_id: uuid, course_id: uuid.nullable(), batch_id: uuid.nullable(),
}).passthrough()) })
export const materialPaginationSchema = z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() })
export const materialsListResponseSchema = z.object({ data: z.object({ materials: z.array(materialWithTargetsSchema) }), pagination: materialPaginationSchema }).passthrough()
export const materialDetailResponseSchema = z.object({ data: z.object({ material: materialWithTargetsSchema }) }).passthrough()
export const materialMutationResponseSchema = z.object({ data: z.object({ material: academicMaterialSchema, targets: materialWithTargetsSchema.shape.targets }) }).passthrough()

export const listMaterialsParamsSchema = z.object({
  status: z.enum(MATERIAL_STATUSES).optional(), resource_type: z.enum(MATERIAL_TYPES).optional(), subject_id: uuid.optional(),
  course_id: uuid.optional(), batch_id: uuid.optional(), search: z.string().trim().max(100).optional(),
  limit: z.number().int().min(1).max(100).optional(), offset: z.number().int().nonnegative().optional(),
}).strict()

const sourceSchema = { file_id: uuid.nullable().optional(), external_url: z.string().url().max(2048).nullable().optional() }
const materialPayloadBaseSchema = z.object({
  title: z.string().trim().min(1, "Enter a material title.").max(200),
  description: z.string().trim().max(4000).nullable().optional(),
  resource_type: z.enum(MATERIAL_TYPES), subject_id: uuid.nullable().optional(), ...sourceSchema,
}).strict().superRefine((value, context) => {
  const hasFile = Boolean(value.file_id)
  const hasUrl = Boolean(value.external_url)
  if (hasFile === hasUrl) context.addIssue({ code: "custom", message: "Provide exactly one private file reference or HTTPS URL." })
  if ((value.resource_type === "document" || value.resource_type === "image") !== hasFile) {
    context.addIssue({ code: "custom", path: ["resource_type"], message: "Documents and images require an existing file reference; links require an HTTPS URL." })
  }
  if (value.external_url) {
    try {
      const url = new URL(value.external_url)
      if (url.protocol !== "https:" || url.username || url.password || ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname.toLowerCase())) {
        context.addIssue({ code: "custom", path: ["external_url"], message: "Use a public HTTPS URL without credentials." })
      }
    } catch {
      context.addIssue({ code: "custom", path: ["external_url"], message: "Enter a valid public HTTPS URL." })
    }
  }
})
export const createMaterialPayloadSchema = materialPayloadBaseSchema
export const updateMaterialPayloadSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(), description: z.string().trim().max(4000).nullable().optional(),
  resource_type: z.enum(MATERIAL_TYPES).optional(), subject_id: uuid.nullable().optional(), ...sourceSchema,
}).strict().refine((value) => Object.keys(value).length > 0, "Update at least one material field.")
export const setMaterialTargetsPayloadSchema = z.object({ targets: z.array(materialTargetSchema).max(100) }).strict()

export type MaterialResourceType = (typeof MATERIAL_TYPES)[number]
export type MaterialStatus = (typeof MATERIAL_STATUSES)[number]
export type MaterialListParams = z.infer<typeof listMaterialsParamsSchema>
export type MaterialTarget = z.infer<typeof materialTargetSchema>
export type CreateMaterialInput = z.infer<typeof createMaterialPayloadSchema>
export type UpdateMaterialInput = z.infer<typeof updateMaterialPayloadSchema>
export type SetMaterialTargetsInput = z.infer<typeof setMaterialTargetsPayloadSchema>
