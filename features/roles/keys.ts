import { instituteQueryKeys } from "@/features/institutes/keys"

import type { ListRolesParams } from "./types"

export const roleQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "roles"),
  list: (
    instituteId: string | null | undefined,
    params?: ListRolesParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "roles", "list", {
      status: params?.status ?? null,
    }),
  detail: (
    instituteId: string | null | undefined,
    roleId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "roles",
      "detail",
      roleId ?? null
    ),
  catalog: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "permissions", "catalog"),
} as const
