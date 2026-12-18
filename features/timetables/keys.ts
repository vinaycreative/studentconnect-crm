import { instituteQueryKeys } from "@/features/institutes/keys"

import type { HolidayListParams, LectureListParams, TimetableQueryFilters } from "./types"

export const timetableQueryKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "timetables"),
  list: (instituteId: string | null | undefined, filters: TimetableQueryFilters) => instituteQueryKeys.scoped(instituteId, "timetables", "list", filters),
  detail: (instituteId: string | null | undefined, timetableId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "timetables", "detail", timetableId ?? null),
  lectures: (instituteId: string | null | undefined, timetableId: string | null | undefined, params: LectureListParams) => instituteQueryKeys.scoped(instituteId, "timetables", "lectures", timetableId ?? null, params),
  holidays: (instituteId: string | null | undefined, params: HolidayListParams) => instituteQueryKeys.scoped(instituteId, "academic-holidays", "list", params),
} as const
