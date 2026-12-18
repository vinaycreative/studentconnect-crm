import type { z } from "zod"

import type {
  academicHolidaySchema,
  holidayMutationPayloadSchema,
  holidayUpdatePayloadSchema,
  generateLecturesResponseSchema,
  holidayListParamsSchema,
  lectureListParamsSchema,
  lectureSchema,
  timetableCreatePayloadSchema,
  timetableFormSchema,
  timetableListParamsSchema,
  timetableListStatusSchema,
  timetableSchema,
  timetableStatusSchema,
  timetableUpdatePayloadSchema,
} from "./schema"

export type TimetableStatus = z.infer<typeof timetableStatusSchema>
export type TimetableListStatus = z.infer<typeof timetableListStatusSchema>
export type AcademicTimetable = z.infer<typeof timetableSchema>
export type AcademicLecture = z.infer<typeof lectureSchema>
export type AcademicHoliday = z.infer<typeof academicHolidaySchema>
export type CreateHolidayInput = z.infer<typeof holidayMutationPayloadSchema>
export type UpdateHolidayInput = z.infer<typeof holidayUpdatePayloadSchema>
export type TimetableListParams = z.infer<typeof timetableListParamsSchema>
export type LectureListParams = z.infer<typeof lectureListParamsSchema>
export type HolidayListParams = z.infer<typeof holidayListParamsSchema>
export type CreateTimetableInput = z.infer<typeof timetableCreatePayloadSchema>
export type UpdateTimetableInput = z.infer<typeof timetableUpdatePayloadSchema>
export type TimetableFormValues = z.infer<typeof timetableFormSchema>
export type GenerateLecturesResult = z.infer<typeof generateLecturesResponseSchema>["data"]

export type TimetableQueryFilters = {
  status: TimetableListStatus
  batch_id?: string
  professor_id?: string
}

export type TimetablesListResult = {
  data: { timetables: AcademicTimetable[] }
  pagination: { total: number; limit: number; offset: number }
}

export type HolidayListResult = {
  data: { holidays: AcademicHoliday[] }
  pagination: { total: number; limit: number; offset: number }
}

export type LecturesListResult = {
  data: { lectures: AcademicLecture[] }
  pagination: { total: number; limit: number; offset: number }
}

export type TimetableLifecycleAction = "deactivate" | "reactivate" | "archive"

export const WEEKDAY_LABELS = [
  { value: 1, short: "Mon", full: "Monday" },
  { value: 2, short: "Tue", full: "Tuesday" },
  { value: 3, short: "Wed", full: "Wednesday" },
  { value: 4, short: "Thu", full: "Thursday" },
  { value: 5, short: "Fri", full: "Friday" },
  { value: 6, short: "Sat", full: "Saturday" },
  { value: 7, short: "Sun", full: "Sunday" },
] as const
