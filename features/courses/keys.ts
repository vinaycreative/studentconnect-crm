import { instituteQueryKeys } from "@/features/institutes/keys"

import { COURSE_DEFAULT_PAGE_LIMIT } from "./schema"
import type { ListCoursesParams } from "./types"

export const courseQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "courses"),
  list: (
    instituteId: string | null | undefined,
    params?: ListCoursesParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "courses", "list", {
      search: params?.search?.trim() || null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      branch_availability_type: params?.branch_availability_type ?? null,
      branch_id: params?.branch_id ?? null,
      subject_id: params?.subject_id ?? null,
      limit: params?.limit ?? COURSE_DEFAULT_PAGE_LIMIT,
      offset: params?.offset ?? 0,
    }),
  detail: (
    instituteId: string | null | undefined,
    courseId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "courses",
      "detail",
      courseId ?? null
    ),
  branches: (
    instituteId: string | null | undefined,
    courseId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "courses",
      "branches",
      courseId ?? null
    ),
  subjects: (
    instituteId: string | null | undefined,
    courseId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "courses",
      "subjects",
      courseId ?? null
    ),
} as const
