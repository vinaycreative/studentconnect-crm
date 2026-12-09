import { z } from "zod"

import {
  apiDataEnvelopeSchema,
  branchAccessTypeSchema,
  instituteWithMembershipSchema,
} from "@/features/auth/schema"

export const institutePaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const listInstitutesResultSchema = z.object({
  data: z.object({
    institutes: z.array(instituteWithMembershipSchema),
  }),
  pagination: institutePaginationSchema,
})

export const switchInstituteMembershipSchema = z.object({
  id: z.string().uuid(),
  branch_access_type: branchAccessTypeSchema,
  is_owner: z.boolean(),
})

export const switchInstituteResultSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal("Bearer"),
  expires_in: z.number().positive(),
  institute_id: z.string().uuid(),
  membership: switchInstituteMembershipSchema,
})

export const switchInstituteDataEnvelopeSchema = apiDataEnvelopeSchema(
  switchInstituteResultSchema
)

export const instituteUuidSchema = z.string().uuid()
