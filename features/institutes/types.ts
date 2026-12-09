import type { z } from "zod"

import type { branchAccessTypeSchema } from "@/features/auth/schema"
import type {
  InstituteAccessState,
  InstituteWithMembership,
  MembershipSummary,
} from "@/features/auth/types"

export type BranchAccessType = z.infer<typeof branchAccessTypeSchema>

import type {
  institutePaginationSchema,
  listInstitutesResultSchema,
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
