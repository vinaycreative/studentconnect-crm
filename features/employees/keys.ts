import { instituteQueryKeys } from "@/features/institutes/keys"

import type { ListEmployeesParams } from "./types"

export const employeeQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "employees"),
  list: (
    instituteId: string | null | undefined,
    params?: ListEmployeesParams,
  ) =>
    instituteQueryKeys.scoped(instituteId, "employees", "list", {
      search: params?.search ?? null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      employment_type: params?.employment_type ?? null,
      member_id: params?.member_id ?? null,
      branch_id: params?.branch_id ?? null,
      is_professor:
        params?.is_professor === undefined ? null : params.is_professor,
      joining_date_from: params?.joining_date_from ?? null,
      joining_date_to: params?.joining_date_to ?? null,
      limit: params?.limit ?? null,
      offset: params?.offset ?? null,
    }),
  detail: (
    instituteId: string | null | undefined,
    employeeId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "employees",
      "detail",
      employeeId ?? null,
    ),
} as const
