import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { lectureCancelSchema, lectureCreateSchema, lectureDetailResponseSchema, lectureListResponseSchema, lectureRescheduleSchema, lectureSubstituteSchema } from "./schema"
import type { CreateLectureInput, Lecture, RescheduleLectureInput } from "./schema"

const uuid = z.string().uuid()

function institutePath(instituteId: string, suffix = "") {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
  return `/institutes/${uuid.parse(instituteId)}${suffix}`
}

export type LectureQuery = {
  batch_id?: string
  professor_id?: string
  status?: Lecture["status"]
  starts_after?: string
  starts_before?: string
  limit?: number
  offset?: number
}

export async function listLectures(instituteId: string, params: LectureQuery = {}, signal?: AbortSignal) {
  const query = z.object({
    batch_id: uuid.optional(),
    professor_id: uuid.optional(),
    status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]).optional(),
    starts_after: z.string().datetime({ offset: true }).optional(),
    starts_before: z.string().datetime({ offset: true }).optional(),
    limit: z.number().int().min(1).max(100).optional(),
    offset: z.number().int().nonnegative().optional(),
  }).strict().refine((value) => !value.starts_after || !value.starts_before || Date.parse(value.starts_before) > Date.parse(value.starts_after), {
    path: ["starts_before"], message: "End date must be after start date.",
  }).parse(params)
  const { data } = await http.get(institutePath(instituteId, "/lectures"), { params: query, signal, instituteId })
  return lectureListResponseSchema.parse(data)
}

export async function listAllLectures(instituteId: string, params: Omit<LectureQuery, "limit" | "offset"> = {}, signal?: AbortSignal): Promise<Lecture[]> {
  const rows: Lecture[] = []
  let offset = 0
  let total = 0
  do {
    const page = await listLectures(instituteId, { ...params, limit: 100, offset }, signal)
    rows.push(...page.data.lectures)
    total = page.pagination.total
    if (!page.data.lectures.length) break
    offset += page.data.lectures.length
  } while (offset < total)
  return rows
}

export async function getLecture(instituteId: string, lectureId: string, signal?: AbortSignal): Promise<Lecture> {
  const { data } = await http.get(institutePath(instituteId, `/lectures/${uuid.parse(lectureId)}`), { signal, instituteId })
  return lectureDetailResponseSchema.parse(data).data.lecture
}

export async function createLecture(instituteId: string, input: CreateLectureInput): Promise<Lecture> {
  const payload = lectureCreateSchema.parse(input)
  const { data } = await http.post(institutePath(instituteId, "/lectures"), payload, { instituteId })
  return lectureDetailResponseSchema.parse(data).data.lecture
}

async function lectureAction(instituteId: string, lectureId: string, action: string, payload?: unknown): Promise<Lecture> {
  const { data } = await http.post(institutePath(instituteId, `/lectures/${uuid.parse(lectureId)}/${action}`), payload, { instituteId })
  return lectureDetailResponseSchema.parse(data).data.lecture
}

export async function rescheduleLecture(instituteId: string, lectureId: string, input: RescheduleLectureInput): Promise<Lecture> {
  return lectureAction(instituteId, lectureId, "reschedule", lectureRescheduleSchema.parse(input))
}

export async function substituteLectureTeacher(instituteId: string, lectureId: string, input: { professor_id: string; reason: string }): Promise<Lecture> {
  return lectureAction(instituteId, lectureId, "substitute", lectureSubstituteSchema.parse(input))
}

export async function cancelLecture(instituteId: string, lectureId: string, reason: string): Promise<Lecture> {
  return lectureAction(instituteId, lectureId, "cancel", lectureCancelSchema.parse({ reason }))
}

export const startLecture = (instituteId: string, lectureId: string) => lectureAction(instituteId, lectureId, "start")
export const completeLecture = (instituteId: string, lectureId: string) => lectureAction(instituteId, lectureId, "complete")
