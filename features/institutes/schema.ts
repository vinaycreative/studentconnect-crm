import { z } from "zod"

import {
  apiDataEnvelopeSchema,
  branchAccessTypeSchema,
  instituteRoleSchema,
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

export const institutePermissionSchema = z.object({
  id: z.string().uuid(),
  key: z.string(),
  module: z.string(),
  description: z.string().nullable(),
})

export const instituteRoleWithPermissionsSchema = instituteRoleSchema.extend({
  permissions: z.array(institutePermissionSchema),
})

export const branchSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  is_default: z.boolean(),
  status: z.enum(["active", "inactive", "archived"]),
})

export const selfAuthorizationResultSchema = z.object({
  institute_id: z.string().uuid(),
  member_id: z.string().uuid(),
  is_owner: z.boolean(),
  roles: z.array(instituteRoleWithPermissionsSchema),
  effective_permissions: z.array(z.string()),
  permissions: z.array(institutePermissionSchema),
  branch_access: z.object({
    branch_access_type: branchAccessTypeSchema,
    is_all_branches: z.boolean(),
    branch_ids: z.array(z.string().uuid()),
    branches: z.array(branchSummarySchema),
  }),
})

export const selfAuthorizationDataEnvelopeSchema = apiDataEnvelopeSchema(
  selfAuthorizationResultSchema
)
