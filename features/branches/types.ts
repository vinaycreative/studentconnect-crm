import type { z } from "zod"

import type {
  branchFormSchema,
  branchLifecycleReplacementPayloadSchema,
  branchPaginationSchema,
  branchStatusSchema,
  createBranchPayloadSchema,
  instituteBranchSchema,
  listBranchesParamsSchema,
  listBranchesResponseSchema,
  updateBranchPayloadSchema,
} from "./schema"

export type BranchStatus = z.infer<typeof branchStatusSchema>
export type InstituteBranch = z.infer<typeof instituteBranchSchema>
export type BranchPagination = z.infer<typeof branchPaginationSchema>
export type ListBranchesParams = z.infer<typeof listBranchesParamsSchema>
export type ListBranchesResult = z.infer<typeof listBranchesResponseSchema>
export type CreateBranchInput = z.infer<typeof createBranchPayloadSchema>
export type UpdateBranchInput = z.infer<typeof updateBranchPayloadSchema>
export type BranchLifecycleReplacementInput = z.infer<
  typeof branchLifecycleReplacementPayloadSchema
>
export type BranchFormValues = z.infer<typeof branchFormSchema>

export type BranchStatusFilter =
  | "non_archived"
  | "active"
  | "inactive"
  | "archived"
  | "all"

export type BranchLifecycleAction =
  | "activate"
  | "deactivate"
  | "archive"
  | "set_default"
