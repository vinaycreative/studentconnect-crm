import { instituteQueryKeys } from "@/features/institutes/keys"

import { SUBJECT_DEFAULT_PAGE_LIMIT } from "./schema"
import type { ListSubjectsParams } from "./types"

export const subjectQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "subjects"),
  list: (
    instituteId: string | null | undefined,
    params?: ListSubjectsParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "subjects", "list", {
      search: params?.search?.trim() || null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      course_id: params?.course_id ?? null,
      limit: params?.limit ?? SUBJECT_DEFAULT_PAGE_LIMIT,
      offset: params?.offset ?? 0,
    }),
  detail: (
    instituteId: string | null | undefined,
    subjectId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "subjects",
      "detail",
      subjectId ?? null
    ),
} as const
