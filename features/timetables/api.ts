import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  generateLecturesResponseSchema,
  academicHolidaySchema,
  holidayMutationPayloadSchema,
  holidayUpdatePayloadSchema,
  holidayListParamsSchema,
  holidayListResponseSchema,
  lectureListParamsSchema,
  lectureListResponseSchema,
  timetableCreatePayloadSchema,
  timetableDetailResponseSchema,
  timetableListParamsSchema,
  timetableListResponseSchema,
  timetableUpdatePayloadSchema,
} from "./schema"
import type {
  CreateTimetableInput,
  CreateHolidayInput,
  HolidayListParams,
  LectureListParams,
  TimetableLifecycleAction,
  TimetableListParams,
  UpdateTimetableInput,
  UpdateHolidayInput,
} from "./types"

const uuidSchema = z.string().uuid()

function configured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError("API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).", { code: "CONFIG_ERROR" })
  }
}

function institutePath(instituteId: string): string {
  return `/institutes/${uuidSchema.parse(instituteId)}`
}

export async function listTimetables(
  instituteId: string,
  params?: TimetableListParams,
  signal?: AbortSignal,
) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const validated = params ? timetableListParamsSchema.parse(params) : undefined
  const { data } = await http.get(`${institutePath(id)}/timetables`, {
    params: validated,
    signal,
    instituteId: id,
  })
  return timetableListResponseSchema.parse(data)
}

export async function getTimetable(instituteId: string, timetableId: string, signal?: AbortSignal) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const scheduleId = uuidSchema.parse(timetableId)
  const { data } = await http.get(`${institutePath(id)}/timetables/${scheduleId}`, { signal, instituteId: id })
  return timetableDetailResponseSchema.parse(data).data.timetable
}

export async function createTimetable(instituteId: string, input: CreateTimetableInput) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const body = timetableCreatePayloadSchema.parse(input)
  const { data } = await http.post(`${institutePath(id)}/timetables`, body, { instituteId: id })
  return timetableDetailResponseSchema.parse(data).data.timetable
}

export async function updateTimetable(instituteId: string, timetableId: string, input: UpdateTimetableInput) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const scheduleId = uuidSchema.parse(timetableId)
  const body = timetableUpdatePayloadSchema.parse(input)
  const { data } = await http.patch(`${institutePath(id)}/timetables/${scheduleId}`, body, { instituteId: id })
  return timetableDetailResponseSchema.parse(data).data.timetable
}

export async function transitionTimetable(instituteId: string, timetableId: string, action: TimetableLifecycleAction) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const scheduleId = uuidSchema.parse(timetableId)
  const { data } = await http.post(`${institutePath(id)}/timetables/${scheduleId}/${action}`, undefined, { instituteId: id })
  return timetableDetailResponseSchema.parse(data).data.timetable
}

export async function generateTimetableLectures(instituteId: string, timetableId: string) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const scheduleId = uuidSchema.parse(timetableId)
  const { data } = await http.post(`${institutePath(id)}/timetables/${scheduleId}/generate`, undefined, { instituteId: id })
  return generateLecturesResponseSchema.parse(data).data
}

export async function listAcademicLectures(instituteId: string, params?: LectureListParams, signal?: AbortSignal) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const validated = params ? lectureListParamsSchema.parse(params) : undefined
  const { data } = await http.get(`${institutePath(id)}/lectures`, { params: validated, signal, instituteId: id })
  return lectureListResponseSchema.parse(data)
}

export async function listAcademicHolidays(instituteId: string, params?: HolidayListParams, signal?: AbortSignal) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const validated = params ? holidayListParamsSchema.parse(params) : undefined
  const { data } = await http.get(`${institutePath(id)}/holidays`, { params: validated, signal, instituteId: id })
  return holidayListResponseSchema.parse(data)
}

export async function getAcademicHoliday(instituteId: string, holidayId: string, signal?: AbortSignal) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const holiday = uuidSchema.parse(holidayId)
  const { data } = await http.get(`${institutePath(id)}/holidays/${holiday}`, { signal, instituteId: id })
  return z.object({ data: z.object({ holiday: academicHolidaySchema }) }).parse(data).data.holiday
}

export async function createAcademicHoliday(instituteId: string, input: CreateHolidayInput) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const body = holidayMutationPayloadSchema.parse(input)
  const { data } = await http.post(`${institutePath(id)}/holidays`, body, { instituteId: id })
  return z.object({ data: z.object({ holiday: academicHolidaySchema }) }).parse(data).data.holiday
}

export async function updateAcademicHoliday(instituteId: string, holidayId: string, input: UpdateHolidayInput) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const holiday = uuidSchema.parse(holidayId)
  const body = holidayUpdatePayloadSchema.parse(input)
  const { data } = await http.patch(`${institutePath(id)}/holidays/${holiday}`, body, { instituteId: id })
  return z.object({ data: z.object({ holiday: academicHolidaySchema }) }).parse(data).data.holiday
}

export async function deleteAcademicHoliday(instituteId: string, holidayId: string) {
  configured()
  const id = uuidSchema.parse(instituteId)
  const holiday = uuidSchema.parse(holidayId)
  await http.delete(`${institutePath(id)}/holidays/${holiday}`, { instituteId: id })
}
