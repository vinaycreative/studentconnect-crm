import { z } from "zod"

const uuid = z.string().uuid()

export const receptionVisitSchema = z.object({
  id: uuid,
  institute_id: uuid,
  branch_id: uuid,
  student_id: uuid,
  attendance_date: z.string(),
  checked_in_at: z.string(),
  checked_out_at: z.string().nullable(),
  status: z.enum(["open", "closed", "voided"]),
  source: z.enum(["card_scan", "manual"]),
}).passthrough()

export const receptionVisitListItemSchema = z.object({
  visit: receptionVisitSchema,
  student: z.object({
    id: uuid,
    student_code: z.string(),
    name: z.string(),
    photo_url: z.string().nullable(),
  }).passthrough(),
  branch: z.object({ id: uuid, code: z.string(), name: z.string() }).passthrough(),
})

export const visitListResponseSchema = z.object({
  data: z.object({ visits: z.array(receptionVisitListItemSchema) }),
  pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }),
})

export const visitMutationResponseSchema = z.object({ data: z.object({ visit: receptionVisitSchema }) })
export const checkVisitPayloadSchema = z.object({ branch_id: uuid, card_token: z.string().trim().min(1).max(256) }).strict()
export const manualVisitPayloadSchema = z.object({ branch_id: uuid, student_id: uuid, reason: z.string().trim().min(1).max(1000) }).strict()

export type ReceptionVisit = z.infer<typeof receptionVisitSchema>
export type ReceptionVisitListItem = z.infer<typeof receptionVisitListItemSchema>
export type VisitListResult = z.infer<typeof visitListResponseSchema>
export type CheckVisitInput = z.infer<typeof checkVisitPayloadSchema>
export type ManualVisitInput = z.infer<typeof manualVisitPayloadSchema>
