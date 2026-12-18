"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { getAcademicHoliday, getTimetable, listAcademicHolidays, listAcademicLectures, listTimetables } from "../api"
import { timetableQueryKeys } from "../keys"
import type { HolidayListParams, LectureListParams, TimetableQueryFilters } from "../types"

const NON_RETRYABLE = new Set([400, 401, 403, 404])

export function shouldRetryTimetableQuery(failureCount: number, error: unknown): boolean {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError) {
    if (["CONFIG_ERROR", "INSTITUTE_CONTEXT_TRANSITIONING", "INSTITUTE_CONTEXT_MISSING", "INSTITUTE_CONTEXT_MISMATCH"].includes(error.code ?? "")) return false
    if (error.status !== null && NON_RETRYABLE.has(error.status)) return false
  }
  return failureCount < 1
}

export function useTimetablesList(filters: TimetableQueryFilters, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: timetableQueryKeys.list(instituteId, filters),
    queryFn: async ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      const statuses = filters.status === "all" ? ["active", "inactive", "archived"] as const : [filters.status]
      const timetables = []
      for (const status of statuses) {
        let offset = 0
        let total = 0
        do {
          const page = await listTimetables(instituteId, {
            status,
            batch_id: filters.batch_id,
            professor_id: filters.professor_id,
            limit: 100,
            offset,
          }, signal)
          timetables.push(...page.data.timetables)
          total = page.pagination.total
          if (page.data.timetables.length === 0) break
          offset += page.data.timetables.length
        } while (offset < total)
      }
      return {
        data: { timetables: timetables.sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)) },
        pagination: { total: timetables.length, limit: timetables.length, offset: 0 },
      }
    },
    enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryTimetableQuery,
  })
}

export function useTimetableDetails(timetableId: string | null) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: timetableQueryKeys.detail(instituteId, timetableId),
    queryFn: ({ signal }) => {
      if (!instituteId || !timetableId) throw new HttpError("Timetable UUID is required.", { code: "VALIDATION_ERROR" })
      return getTimetable(instituteId, timetableId, signal)
    },
    enabled: Boolean(instituteId && timetableId) && isReady && !isSwitching,
    retry: shouldRetryTimetableQuery,
  })
}

export function useTimetableHolidays(params: HolidayListParams) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: timetableQueryKeys.holidays(instituteId, params),
    queryFn: async ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      const rows = []
      let offset = 0
      let total = 0
      do {
        const page = await listAcademicHolidays(instituteId, { ...params, limit: 100, offset }, signal)
        rows.push(...page.data.holidays)
        total = page.pagination.total
        if (page.data.holidays.length === 0) break
        offset += page.data.holidays.length
      } while (offset < total)
      return rows
    },
    enabled: Boolean(instituteId) && isReady && !isSwitching,
    staleTime: 60_000,
    retry: shouldRetryTimetableQuery,
  })
}

export function useAcademicHolidayDetails(holidayId: string | null) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: timetableQueryKeys.holidayDetail(instituteId, holidayId),
    queryFn: () => {
      if (!instituteId || !holidayId) throw new HttpError("Holiday UUID is required.", { code: "VALIDATION_ERROR" })
      return getAcademicHoliday(instituteId, holidayId)
    },
    enabled: Boolean(instituteId && holidayId) && isReady && !isSwitching,
    retry: shouldRetryTimetableQuery,
  })
}

export function useUpcomingTimetableLectures(timetableId: string | null, batchId: string | null, professorId: string | null) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const keyParams: LectureListParams = {
    batch_id: batchId ?? undefined,
    professor_id: professorId ?? undefined,
    status: "scheduled",
  }
  return useQuery({
    queryKey: timetableQueryKeys.lectures(instituteId, timetableId, keyParams),
    queryFn: async ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      const now = Date.now()
      const params: LectureListParams = {
        ...keyParams,
        starts_after: new Date(now).toISOString(),
        starts_before: new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString(),
        limit: 100,
        offset: 0,
      }
      const rows = []
      let offset = 0
      let total = 0
      do {
        const page = await listAcademicLectures(instituteId, { ...params, offset }, signal)
        rows.push(...page.data.lectures.filter((lecture) => lecture.timetable_id === timetableId))
        total = page.pagination.total
        if (page.data.lectures.length === 0) break
        offset += page.data.lectures.length
      } while (offset < total)
      return rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    },
    enabled: Boolean(instituteId && timetableId && batchId && professorId) && isReady && !isSwitching,
    staleTime: 30_000,
    retry: shouldRetryTimetableQuery,
  })
}
