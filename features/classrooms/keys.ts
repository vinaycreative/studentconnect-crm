import { instituteQueryKeys } from "@/features/institutes/keys"

import { CLASSROOM_DEFAULT_PAGE_LIMIT } from "./schema"
import type { ListClassroomsParams } from "./types"

export const classroomQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "classrooms"),
  list: (
    instituteId: string | null | undefined,
    params?: ListClassroomsParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "classrooms", "list", {
      search: params?.search?.trim() || null,
      branch_id: params?.branch_id ?? null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      limit: params?.limit ?? CLASSROOM_DEFAULT_PAGE_LIMIT,
      offset: params?.offset ?? 0,
    }),
  detail: (
    instituteId: string | null | undefined,
    classroomId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "classrooms",
      "detail",
      classroomId ?? null
    ),
} as const
