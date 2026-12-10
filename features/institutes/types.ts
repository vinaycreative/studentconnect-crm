import type { z } from "zod"

import type { branchAccessTypeSchema } from "@/features/auth/schema"
import type {
  InstituteAccessState,
  InstituteWithMembership,
  MembershipSummary,
} from "@/features/auth/types"

export type BranchAccessType = z.infer<typeof branchAccessTypeSchema>

import type {
  additionalInstituteResultSchema,
  branchSummarySchema,
  createAdditionalInstituteFormSchema,
  createAdditionalInstituteInputSchema,
  institutePaginationSchema,
  institutePermissionSchema,
  instituteRoleWithPermissionsSchema,
  listInstitutesResultSchema,
  onboardingStatusResultSchema,
  selfAuthorizationResultSchema,
  switchInstituteMembershipSchema,
  switchInstituteResultSchema,
} from "./schema"

export type {
  InstituteAccessState,
  InstituteWithMembership,
  MembershipSummary,
}

export type InstitutePagination = z.infer<typeof institutePaginationSchema>
export type ListInstitutesResult = z.infer<typeof listInstitutesResultSchema>
export type SwitchInstituteMembership = z.infer<
  typeof switchInstituteMembershipSchema
>
export type SwitchInstituteResult = z.infer<typeof switchInstituteResultSchema>
export type InstitutePermission = z.infer<typeof institutePermissionSchema>
export type InstituteRoleWithPermissions = z.infer<
  typeof instituteRoleWithPermissionsSchema
>
export type BranchSummary = z.infer<typeof branchSummarySchema>
export type SelfAuthorizationResult = z.infer<
  typeof selfAuthorizationResultSchema
>
export type OnboardingStatusResult = z.infer<
  typeof onboardingStatusResultSchema
>
export type AdditionalInstituteResult = z.infer<
  typeof additionalInstituteResultSchema
>
export type CreateAdditionalInstituteInput = z.input<
  typeof createAdditionalInstituteInputSchema
>
export type CreateAdditionalInstituteFormValues = z.infer<
  typeof createAdditionalInstituteFormSchema
>

export type ListInstitutesParams = {
  status?: "pending" | "active" | "suspended"
  limit?: number
  offset?: number
}

export type InstituteInitStatus =
  | "idle"
  | "discovering"
  | "selecting_required"
  | "switching"
  | "ready"
  | "empty"
  | "error"

export type SwitchInstituteOutcome =
  | {
      switched: true
      instituteId: string
      institute: InstituteWithMembership | null
    }
  | {
      switched: false
      reason: "already_active" | "superseded" | "unauthenticated"
    }
