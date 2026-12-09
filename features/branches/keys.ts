import { instituteQueryKeys } from "@/features/institutes/keys"

import type { ListBranchesParams } from "./types"

export const branchQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "branches"),
  list: (
    instituteId: string | null | undefined,
    params?: ListBranchesParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "branches", "list", {
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      limit: params?.limit ?? 50,
      offset: params?.offset ?? 0,
    }),
  replacementCandidates: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "branches", "replacement-candidates"),
  detail: (
    instituteId: string | null | undefined,
    branchId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "branches",
      "detail",
      branchId ?? null
    ),
} as const
