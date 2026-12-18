import { instituteQueryKeys } from "@/features/institutes/keys"

import type { LectureQuery } from "./api"

export const lectureQueryKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "lectures"),
  list: (instituteId: string | null | undefined, query: LectureQuery) => instituteQueryKeys.scoped(instituteId, "lectures", "list", query),
  detail: (instituteId: string | null | undefined, lectureId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "lectures", "detail", lectureId ?? null),
} as const
